/** One page per picture (JPEG or PNG), each page the shape of its picture, or all of them on paper with a margin. */
export async function imagesToPdf(images: Blob[], paper?: { width: number; height: number; margin: number }): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib'), doc = await PDFDocument.create();
  for (const b of images) {
    const bytes = await b.arrayBuffer(), img = b.type === 'image/png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    if (paper) {
      const turned = img.width > img.height, W = turned ? paper.height : paper.width, H = turned ? paper.width : paper.height, k = Math.min((W - paper.margin * 2) / img.width, (H - paper.margin * 2) / img.height), w = img.width * k, h = img.height * k;
      doc.addPage([W, H]).drawImage(img, { x: (W - w) / 2, y: (H - h) / 2, width: w, height: h });
    } else { const k = Math.min(1, 1190 / Math.max(img.width, img.height)); doc.addPage([img.width * k, img.height * k]).drawImage(img, { x: 0, y: 0, width: img.width * k, height: img.height * k }); }
  }
  return new Blob([(await doc.save()) as BlobPart], { type: 'application/pdf' });
}
