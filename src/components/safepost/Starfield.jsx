import React, { useMemo } from "react";

// A calm night sky for SafePost: stars at three depths that softly twinkle
// and drift very slowly, a faint Milky Way haze and a rare shooting star.
// Purely decorative (aria-hidden), fixed behind the page, and still for anyone
// who has asked their device for reduced motion.

const TINTS = ["#FFFFFF", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#E3ECFF", "#D6E4FF", "#FFF4DE", "#FFE2C2"];

// Seeded, so the sky is the same on every visit and every render.
function makeRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Positions are percentages of a layer a little larger than the screen, so
// the drift never shows an empty edge. Two in five stars sit in a diagonal band.
function makeLayer(rnd, count, minSize, maxSize, bigChance) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    const x = rnd() * 100;
    const inBand = rnd() < 0.4;
    const y = inBand ? 82 - x * 0.62 + (rnd() + rnd() + rnd() - 1.5) * 14 : rnd() * 100;
    const big = rnd() < bigChance;
    const size = big ? maxSize + rnd() * 1.2 : minSize + rnd() * (maxSize - minSize);
    const color = TINTS[Math.floor(rnd() * TINTS.length)];
    const style = {
      left: `${x.toFixed(2)}%`,
      top: `${y.toFixed(2)}%`,
      width: `${size.toFixed(2)}px`,
      height: `${size.toFixed(2)}px`,
      background: color,
      opacity: Number((0.4 + rnd() * 0.6).toFixed(2)),
    };
    if (big) style.boxShadow = `0 0 ${(4 + rnd() * 6).toFixed(1)}px 1px ${color}`;
    if (rnd() < 0.75) {
      style.animation = `${big ? "sp-glint" : "sp-twinkle"} ${(4 + rnd() * 7).toFixed(1)}s ease-in-out ${(-rnd() * 11).toFixed(1)}s infinite`;
    }
    stars.push(style);
  }
  return stars;
}

const css = `
@keyframes sp-twinkle{0%,100%{opacity:1}50%{opacity:.2}}
@keyframes sp-glint{0%,100%{opacity:.85;transform:scale(1)}50%{opacity:.3;transform:scale(.7)}}
@keyframes sp-drift-far{0%,100%{transform:translate(0,0)}50%{transform:translate(-30px,12px)}}
@keyframes sp-drift-mid{0%,100%{transform:translate(0,0)}50%{transform:translate(-55px,20px)}}
@keyframes sp-drift-near{0%,100%{transform:translate(0,0)}50%{transform:translate(-80px,30px)}}
@keyframes sp-shoot{0%,80%{transform:translate(0,0) rotate(-24deg);opacity:0}82%{opacity:1}92%{transform:translate(-620px,276px) rotate(-24deg);opacity:0}100%{opacity:0}}
@keyframes sp-float-a{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
@keyframes sp-float-b{0%,100%{transform:translateY(0)}50%{transform:translateY(7px)}}
.sp-star{position:absolute;border-radius:50%}
.sp-layer{position:absolute;left:-6%;top:-6%;width:112%;height:112%}
.sp-far{animation:sp-drift-far 240s ease-in-out infinite}
.sp-mid{animation:sp-drift-mid 170s ease-in-out infinite}
.sp-near{animation:sp-drift-near 120s ease-in-out infinite}
.sp-shoot{animation:sp-shoot 11s ease-in infinite 4s}
.sp-float-a{animation:sp-float-a 9s ease-in-out infinite}
.sp-float-b{animation:sp-float-b 10s ease-in-out infinite 1.5s}
@media (prefers-reduced-motion: reduce){.sp-star,.sp-layer,.sp-shoot,.sp-float-a,.sp-float-b{animation:none!important}}
`;

export default function Starfield() {
  const layers = useMemo(() => {
    const rnd = makeRandom(7);
    return [
      { name: "sp-far", stars: makeLayer(rnd, 300, 0.5, 1.1, 0.02) },
      { name: "sp-mid", stars: makeLayer(rnd, 160, 0.9, 1.6, 0.06) },
      { name: "sp-near", stars: makeLayer(rnd, 60, 1.4, 2.2, 0.25) },
    ];
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden"
      style={{ zIndex: 0, background: "radial-gradient(ellipse at 50% 40%, #0B1030 0%, #04061A 50%, #01020A 100%)" }}
    >
      <style>{css}</style>
      <div
        className="absolute"
        style={{
          left: "-40%",
          top: "35%",
          width: "180%",
          height: "34%",
          transform: "rotate(-23deg)",
          background:
            "radial-gradient(ellipse 30% 60% at 28% 50%, rgba(196,206,255,.16), rgba(196,206,255,0) 70%), radial-gradient(ellipse 25% 50% at 62% 46%, rgba(255,222,200,.13), rgba(255,222,200,0) 70%), radial-gradient(ellipse 45% 70% at 48% 55%, rgba(170,180,255,.1), rgba(170,180,255,0) 75%)",
          filter: "blur(22px)",
        }}
      />
      <div
        className="absolute rounded-full"
        style={{ left: "-15%", bottom: "-20%", width: "55%", height: "60%", background: "radial-gradient(circle, rgba(170,70,160,.14), rgba(170,70,160,0) 65%)", filter: "blur(46px)" }}
      />
      <div
        className="absolute rounded-full"
        style={{ right: "-12%", top: "-22%", width: "55%", height: "60%", background: "radial-gradient(circle, rgba(40,150,190,.12), rgba(40,150,190,0) 65%)", filter: "blur(46px)" }}
      />
      {layers.map((layer) => (
        <div key={layer.name} className={`sp-layer ${layer.name}`}>
          {layer.stars.map((style, i) => (
            <span key={i} className="sp-star" style={style} />
          ))}
        </div>
      ))}
      <div
        className="sp-shoot absolute"
        style={{ right: "6%", top: "7%", width: 180, height: 2, borderRadius: 2, opacity: 0, background: "linear-gradient(90deg, #fff, rgba(190,220,255,.6) 30%, rgba(255,255,255,0))" }}
      />
    </div>
  );
}
