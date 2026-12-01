type GuideVideoProps = {
  file: string;
  title: string;
  description: string;
  duration: string;
};

export function GuideVideo({ file, title, description, duration }: GuideVideoProps) {
  const path = `/video/${file}`;

  return <article className="surface guide-video">
    <div className="guide-video-heading">
      <h3>{title}</h3>
      <span className="guide-video-duration">{duration}</span>
    </div>
    <p>{description}</p>
    <video controls playsInline preload="none" poster={`/illustrations/${file}.webp`} aria-label={title} width={1920} height={1080}>
      <source src={`${path}.mp4`} type="video/mp4" />
      <a href={`${path}.mp4`}>Mở video {title}</a>
    </video>
  </article>;
}
