/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { WaveArt, type WaveArtProps } from "../WaveArt/WaveArt.tsx";

export interface NewsImageSource {
  src: string;
  width: number | null;
  height: number | null;
}

export interface NewsImageProps {
  image?: NewsImageSource;
  art: WaveArtProps;
  credit: { text: string; href?: string };
  eager?: boolean;
}

export function NewsImage(props: NewsImageProps): JSX.Element {
  const image = props.image;
  const credit = props.credit;
  return (
    <figure class="NewsImage">
      <div class="NewsImage-frame">
        <WaveArt {...props.art} />
        {image === undefined ? null : (
          <img
            class="NewsImage-image"
            src={image.src}
            alt=""
            {...(image.width === null ? {} : { width: image.width })}
            {...(image.height === null ? {} : { height: image.height })}
            loading={props.eager === true ? "eager" : "lazy"}
            decoding="async"
            referrerpolicy="no-referrer"
          />
        )}
      </div>
      <figcaption class="NewsImage-credit">
        {credit.href === undefined ? (
          credit.text
        ) : (
          <a class="NewsImage-source" href={credit.href}>
            {credit.text}
          </a>
        )}
      </figcaption>
    </figure>
  );
}
