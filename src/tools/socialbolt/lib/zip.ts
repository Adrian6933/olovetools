/** Media does not compress, so the files are only stored. Repeated names get a number. */
export async function zipOf(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const used = new Set<string>();
  for (const { name, blob } of files) {
    const dot = name.lastIndexOf('.');
    let free = name;
    for (let n = 2; used.has(free); n++) free = `${name.slice(0, dot)} (${n})${name.slice(dot)}`;
    used.add(free);
    zip.file(free, blob);
  }
  return zip.generateAsync({ type: 'blob', compression: 'STORE' });
}
