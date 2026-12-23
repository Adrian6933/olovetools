declare module 'imagetracerjs' {
  const ImageTracer: { imagedataToSVG(image: { data: Uint8ClampedArray; width: number; height: number }, options?: Record<string, unknown>): string };
  export default ImageTracer;
}
