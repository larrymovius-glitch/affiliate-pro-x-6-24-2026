import React, { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Package, ExternalLink, Trash2, Pencil, Search, RefreshCw, Download, Upload, Filter, Star } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import BulkImporter from "@/components/products/BulkImporter";
import SafePostStatus from "@/components/safepost/SafePostStatus";
import { PRODUCT_CATEGORIES } from "@/lib/productCategories";
import { networkForDestination } from "../../api/_lib/tracking.js";
import { productsToCsv } from "@/lib/productCsv";

function ProductForm({ product, onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    name: product?.name || "",
    url: product?.url || "",
    description: product?.description || "",
    commission_rate: product?.commission_rate || "",
    category: product?.category || "",
    image_url: product?.image_url || "",
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ ...form, commission_rate: form.commission_rate ? parseFloat(form.commission_rate) : undefined });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>Product Name</Label>
        <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Product name" required />
      </div>
      <div className="space-y-2">
        <Label>Affiliate URL</Label>
        <Input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://..." required />
      </div>
      <div className="space-y-2">
        <Label>Description</Label>
        <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Brief description" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Commission Rate (%)</Label>
          <Input type="number" step="0.01" value={form.commission_rate} onChange={(e) => setForm({ ...form, commission_rate: e.target.value })} placeholder="10" />
        </div>
        <div className="space-y-2">
          <Label>Category</Label>
          <Select value={form.category || undefined} onValueChange={(v) => setForm({ ...form, category: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Pick a category" />
            </SelectTrigger>
            <SelectContent>
              {/* A product edited from before this list existed may carry a
                  custom value -- keep it selectable instead of silently
                  dropping it when the form re-renders. */}
              {form.category && !PRODUCT_CATEGORIES.includes(form.category) && (
                <SelectItem value={form.category}>{form.category}</SelectItem>
              )}
              {PRODUCT_CATEGORIES.map((cat) => (
                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>Image URL</Label>
        <Input value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="https://..." />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? "Saving..." : product ? "Update" : "Create"}</Button>
      </div>
    </form>
  );
}

const PER_PAGE_OPTIONS = [100, 50, 25];
const PER_PAGE_KEY = "products:perPage";

function readPerPage() {
  try {
    const saved = Number(localStorage.getItem(PER_PAGE_KEY));
    return PER_PAGE_OPTIONS.includes(saved) ? saved : 25;
  } catch {
    return 25;
  }
}

// The share page lists links, not products, so starring a product stars one
// of its links -- the same pick Maya makes when an ad goes out: an active link
// that isn't an ad's own (its clicks would score that ad's opening line).
function linkToStar(productLinks) {
  const active = productLinks.filter((l) => l.is_active !== false);
  const general = active.filter((l) => !l.ad_opening_line);
  return (general.length ? general : active)[0] || null;
}

export default function Products() {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [editProduct, setEditProduct] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(readPerPage);
  const changePerPage = (value) => {
    const n = Number(value);
    setPerPage(n);
    setCurrentPage(1);
    try { localStorage.setItem(PER_PAGE_KEY, String(n)); } catch { /* storage blocked */ }
  };
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["products", currentPage, perPage, search, categoryFilter],
    queryFn: async () => {
      const response = await base44.functions.invoke('getProductsPaginated', {
        page: currentPage,
        limit: perPage,
        search,
        category: categoryFilter
      });
      return response.data;
    },
  });

  const products = data?.products || [];
  const pagination = data?.pagination || { currentPage: 1, totalPages: 0, totalItems: 0, itemsPerPage: perPage };

  // Same query key as the Links page, so a star made on either page shows on both.
  const { data: links = [] } = useQuery({
    queryKey: ["links"],
    queryFn: () => base44.entities.AffiliateLink.list("-created_at", 1000),
  });
  const linksByProduct = {};
  for (const l of links) {
    if (l.product_id) (linksByProduct[l.product_id] ||= []).push(l);
  }

  const { onTouchStart, onTouchMove, onTouchEnd, pullDistance, pulling } = usePullToRefresh(() => refetch());

  // Unstarring clears every starred link of the product, so it really leaves the share page.
  const starMutation = useMutation({
    mutationFn: async (/** @type {any} */ { starred, productLinks }) => {
      if (starred) {
        const featured = productLinks.filter((l) => l.bio_featured_at);
        await Promise.all(featured.map((l) => base44.entities.AffiliateLink.update(l.id, { bio_featured_at: null })));
      } else {
        const link = linkToStar(productLinks);
        if (!link) throw new Error("no link");
        await base44.entities.AffiliateLink.update(link.id, { bio_featured_at: new Date().toISOString() });
      }
    },
    onMutate: async ({ starred, productLinks }) => {
      await queryClient.cancelQueries({ queryKey: ["links"] });
      const previous = queryClient.getQueryData(["links"]);
      const now = new Date().toISOString();
      const pick = starred ? null : linkToStar(productLinks);
      const ids = new Set(productLinks.map((l) => l.id));
      queryClient.setQueryData(["links"], (/** @type {any} */ old) =>
        (old || []).map((l) => {
          if (starred && ids.has(l.id)) return { ...l, bio_featured_at: null };
          if (pick && l.id === pick.id) return { ...l, bio_featured_at: now };
          return l;
        })
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      queryClient.setQueryData(["links"], context.previous);
      toast.error("Couldn't update your share page");
    },
    onSuccess: (_data, { starred }) => {
      queryClient.invalidateQueries({ queryKey: ["links"] });
      toast.success(starred ? "Removed from your share page" : "Added to your share page");
    },
  });

  const renderStar = (product, className) => {
    const productLinks = linksByProduct[product.id] || [];
    const starred = productLinks.some((l) => l.bio_featured_at);
    const canStar = starred || !!linkToStar(productLinks);
    return (
      <Button
        variant="ghost"
        size="icon"
        className={className}
        disabled={!canStar || starMutation.isPending}
        onClick={() => starMutation.mutate({ starred, productLinks })}
        aria-pressed={starred}
        aria-label={`${starred ? "Remove" : "Add"} ${product.name} ${starred ? "from" : "to"} your share page`}
        title={!canStar ? "Make a link for this product first (Links page)" : starred ? "On your share page" : "Add to your share page"}
      >
        <Star className={`w-4 h-4 ${starred ? "fill-amber-400 text-amber-500" : "text-muted-foreground"}`} />
      </Button>
    );
  };

  const createMutation = useMutation({
    // network set here: the column's 'clickbank' default mislabels every other network.
    mutationFn: (/** @type {any} */ data) =>
      base44.entities.Product.create({ ...data, network: networkForDestination(data.url, data.category) }),
    onMutate: async (data) => {
      await queryClient.cancelQueries({ queryKey: ["products"] });
      const previous = queryClient.getQueryData(["products"]);
      const optimistic = { id: `optimistic-${Date.now()}`, ...data, created_at: new Date().toISOString(), _optimistic: true };
      queryClient.setQueryData(["products"], (/** @type {any} */ old) => [optimistic, ...(old || [])]);
      return { previous };
    },
    onError: (_err, _vars, context) => {
      queryClient.setQueryData(["products"], context.previous);
      toast.error("Failed to create product");
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["products"] }); setDialogOpen(false); toast.success("Product created"); },
  });

  const updateMutation = useMutation({
    mutationFn: (/** @type {any} */ { id, data }) => base44.entities.Product.update(id, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: ["products"] });
      const previous = queryClient.getQueryData(["products"]);
      queryClient.setQueryData(["products"], (/** @type {any} */ old) => (old || []).map(p => p.id === id ? { ...p, ...data } : p));
      return { previous };
    },
    onError: (_err, _vars, context) => {
      queryClient.setQueryData(["products"], context.previous);
      toast.error("Failed to update product");
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["products"] }); setDialogOpen(false); setEditProduct(null); toast.success("Product updated"); },
  });

  const deleteMutation = useMutation({
    mutationFn: (/** @type {any} */ id) => base44.entities.Product.delete(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["products"] });
      const previous = queryClient.getQueryData(["products"]);
      queryClient.setQueryData(["products"], (/** @type {any} */ old) => (old || []).filter(p => p.id !== id));
      return { previous };
    },
    onError: (_err, _vars, context) => {
      queryClient.setQueryData(["products"], context.previous);
      toast.error("Failed to delete product");
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["products"] }); toast.success("Product deleted"); },
  });

  const handleSave = (data) => {
    if (editProduct) updateMutation.mutate({ id: editProduct.id, data });
    else createMutation.mutate(data);
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [search, categoryFilter]);

  const handleExport = async () => {
    try {
      const response = await base44.functions.invoke('getProductsPaginated', {
        page: 1,
        limit: 10000,
        search,
        category: categoryFilter
      });
      const blob = new Blob([productsToCsv(response.data.products)], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `products-export-${new Date().toISOString().split("T")[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Products exported");
    } catch (error) {
      toast.error("Failed to export products");
    }
  };

  return (
    <div className="space-y-6" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
      <div className="ptr-indicator" style={{ height: pullDistance }}>
        <RefreshCw className={`w-5 h-5 text-violet-700 dark:text-violet-300 transition-transform ${pulling ? "animate-spin" : ""}`} style={{ transform: `rotate(${pullDistance * 2}deg)` }} />
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">Products</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage your affiliate products</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2" onClick={handleExport} disabled={!data?.pagination?.totalItems}>
            <Download className="w-4 h-4" />
            Export
          </Button>
          <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Upload className="w-4 h-4" />
                Import
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="font-display">Bulk Import Products</DialogTitle>
              </DialogHeader>
              <BulkImporter onComplete={() => { setImportDialogOpen(false); refetch(); }} />
            </DialogContent>
          </Dialog>
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) setEditProduct(null); }}>
            <DialogTrigger asChild>
              <Button className="gap-2 h-11" style={{ userSelect: "none" }}><Plus className="w-4 h-4" /> Add Product</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="font-display">{editProduct ? "Edit Product" : "New Product"}</DialogTitle>
              </DialogHeader>
              <ProductForm
                product={editProduct}
                onSave={handleSave}
                onCancel={() => { setDialogOpen(false); setEditProduct(null); }}
                saving={createMutation.isPending || updateMutation.isPending}
              />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Search products..." 
            value={search} 
            onChange={(e) => setSearch(e.target.value)} 
            className="pl-9" 
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <Filter className="w-4 h-4 mr-2" />
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {/* The full fixed list, not just whatever's already tagged on a
                product -- otherwise this stays empty until someone happens
                to pick a category first, which is the bug being fixed here.
                Union with data.categories so a legacy custom value already
                in use (e.g. "ebay_trending") still shows up as filterable. */}
            {[...new Set([...PRODUCT_CATEGORIES, ...(data?.categories || [])])].sort().map(cat => (
              <SelectItem key={cat} value={cat}>
                {cat}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="sm:ml-auto flex items-center gap-2 text-sm text-muted-foreground">
          <span>Show</span>
          <Select value={String(perPage)} onValueChange={changePerPage}>
            <SelectTrigger className="h-9 w-20" aria-label="Products per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PER_PAGE_OPTIONS.map((n) => (
                <SelectItem key={n} value={String(n)}>{n}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="whitespace-nowrap">per page · {pagination.totalItems} products</span>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
        </div>
      ) : products.length === 0 ? (
        <Card className="p-12 text-center">
          <Package className="w-12 h-12 mx-auto text-muted-foreground/40" />
          <p className="text-muted-foreground mt-4">No products yet — add your first affiliate product</p>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((product) => (
              <Card key={product.id} className="overflow-hidden group hover:shadow-lg transition-shadow">
                {product.image_url && (
                  <div className="relative h-36 bg-muted overflow-hidden">
                    <img src={product.image_url} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    {renderStar(product, "absolute top-2 right-2 h-9 w-9 rounded-full bg-white/90 hover:bg-white shadow-sm dark:bg-black/60 dark:hover:bg-black/80")}
                  </div>
                )}
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold font-display truncate">{product.name}</h3>
                      {product.category && <Badge variant="secondary" className="mt-1 text-xs">{product.category}</Badge>}
                    </div>
                    {product.commission_rate && (
                      <Badge className="bg-emerald-500/10 text-emerald-600 border-0 shrink-0">{product.commission_rate}%</Badge>
                    )}
                  </div>
                  {product.description && <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{product.description}</p>}
                  <SafePostStatus product={product} />
                  <div className="flex items-center gap-1 mt-3 pt-3 border-t">
                    {!product.image_url && renderStar(product, "h-8 w-8")}
                    {product.url && (
                      <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                        <a href={product.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="w-3.5 h-3.5" /></a>
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setEditProduct(product); setDialogOpen(true); }}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => deleteMutation.mutate(product.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-6">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                Previous
              </Button>
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                  const startPage = Math.max(1, Math.min(currentPage - 2, pagination.totalPages - 4));
                  return startPage + i;
                }).map(page => (
                  <Button
                    key={page}
                    variant={currentPage === page ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCurrentPage(page)}
                    className="w-10"
                  >
                    {page}
                  </Button>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.min(pagination.totalPages, p + 1))}
                disabled={currentPage === pagination.totalPages}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}