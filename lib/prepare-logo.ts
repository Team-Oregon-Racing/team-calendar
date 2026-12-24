/** Logos are saved to fit in this many pixels: sharp at the sizes they're shown. */
const MAX_WIDTH = 640;
const MAX_HEIGHT = 192;
/** Big enough to trim neatly before shrinking. */
const WORK_SIZE = 1600;

/**
 * Redraws a logo as a small PNG without its empty edges, before it leaves the
 * admin's device. Redrawing also means an SVG can't bring any code along.
 */
export async function prepareLogo(file: File): Promise<Blob> {
  // An address the browser can load, as an image rather than a page. Some
  // files are named .svg but aren't, so the browser goes by what's inside.
  const start = await file.slice(0, 512).text();
  const isSvg = /<svg|<\?xml/i.test(start);
  const address = URL.createObjectURL(new Blob([file], { type: isSvg ? "image/svg+xml" : "" }));
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    const { naturalWidth: w, naturalHeight: h } = image;
    if (!w || !h) throw new Error("No size");
    // An SVG can be drawn at any size; other pictures only get blurry when enlarged.
    const fit = Math.min(WORK_SIZE / w, WORK_SIZE / h);
    const scale = isSvg ? fit : Math.min(1, fit);
    const work = canvas(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
    work.draw.drawImage(image, 0, 0, work.el.width, work.el.height);

    const box = contentBox(work.draw.getImageData(0, 0, work.el.width, work.el.height));
    const small = Math.min(1, MAX_WIDTH / box.width, MAX_HEIGHT / box.height);
    const out = canvas(Math.max(1, Math.round(box.width * small)), Math.max(1, Math.round(box.height * small)));
    out.draw.drawImage(work.el, box.x, box.y, box.width, box.height, 0, 0, out.el.width, out.el.height);
    return await toPng(out.el);
  } finally {
    URL.revokeObjectURL(address);
  }
}

/**
 * Makes a version for dark mode from a logo prepareLogo() made: black and dark
 * gray turn white, white turns see-through, and colors stay as they are.
 */
export async function darkVersion(logo: Blob): Promise<Blob> {
  const image = await createImageBitmap(logo);
  const { el, draw } = canvas(image.width, image.height);
  draw.drawImage(image, 0, 0);
  image.close();
  const picture = draw.getImageData(0, 0, el.width, el.height);
  const { data } = picture;

  const onWhite = hasWhiteBackground(data);
  // White lettering inside a colored logo stays white; inside a dark one it
  // has to become a gap, or it would disappear.
  let dark = 0;
  let colored = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    if (isDark(data, i)) dark++;
    else if (!isGray(data, i)) colored++;
  }
  const keepWhite = !onWhite && colored > dark;

  for (let i = 0; i < data.length; i += 4) {
    const light = lightness(data, i);
    if (isGray(data, i) || isDark(data, i)) {
      if (keepWhite && light > 0.7) continue;
      // The darker it was, the more solid the white.
      data[i + 3] *= Math.min(1, (1 - light) / 0.7);
      data[i] = data[i + 1] = data[i + 2] = 255;
    } else if (onWhite) {
      // Takes the white background out of a color's soft edges.
      const solid = 1 - Math.min(data[i], data[i + 1], data[i + 2]) / 255;
      for (let c = i; c < i + 3; c++) data[c] = (data[c] - 255 * (1 - solid)) / solid;
      data[i + 3] *= solid;
    }
  }
  draw.putImageData(picture, 0, 0);
  return toPng(el);
}

type Pixels = Uint8ClampedArray;

/** From 0 (black) to 1 (white), as the eye sees it. */
const lightness = (d: Pixels, i: number) => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
const isGray = (d: Pixels, i: number) => Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) < 48;
/** Too dark to see on a dark page, even when it's a color such as navy. */
const isDark = (d: Pixels, i: number) => lightness(d, i) < (isGray(d, i) ? 0.4 : 0.2);

const isWhite = (d: Pixels, i: number) => d[i + 3] > 240 && d[i] > 240 && d[i + 1] > 240 && d[i + 2] > 240;

/** Most of a picture without see-through parts that has white in it, such as a JPG of a logo. */
function hasWhiteBackground(d: Pixels) {
  let clear = 0;
  let white = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 16) clear++;
    else if (isWhite(d, i)) white++;
  }
  const all = d.length / 4;
  return clear < all * 0.01 && white > all * 0.1;
}

const toPng = (el: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    el.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No image"))), "image/png"),
  );

function canvas(width: number, height: number) {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  const draw = el.getContext("2d", { willReadFrequently: true })!;
  draw.imageSmoothingQuality = "high";
  return { el, draw };
}

/** The part of a picture that isn't see-through, or isn't white when it has a white background. */
function contentBox({ data, width, height }: ImageData) {
  const white = isWhite(data, 0);
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const empty = data[i + 3] < 16 || (white && isWhite(data, i));
      if (empty) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right < 0) throw new Error("Nothing in it");
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}
