// A blurred, enlarged copy of a photo or a video's still that fills its box behind it, so one
// of another shape has no empty bars. Enlarged so the blur's soft edges fall outside the box.
// A video source shows its frame at the given time, for a video not yet uploaded.
export function BlurredBackdrop({ src, video }: { src: string; video?: boolean }) {
  const className = "pointer-events-none absolute inset-0 size-full scale-125 object-cover blur-[26px] brightness-90";
  return video ? (
    <video src={src} muted playsInline preload="auto" aria-hidden className={className} />
  ) : (
    <img src={src} alt="" aria-hidden loading="lazy" referrerPolicy="no-referrer" className={className} />
  );
}
