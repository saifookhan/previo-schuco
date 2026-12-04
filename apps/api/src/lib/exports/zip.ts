import JSZip from 'jszip'

/** A zip (as bytes) of the given files. A name that is already taken gets " (2)", " (3)"… before its extension. */
export const buildZip = async (files: { name: string; data: Buffer }[]): Promise<Buffer> => {
  const zip = new JSZip()
  const taken = new Set<string>()
  for (const file of files) {
    const dot = file.name.lastIndexOf('.')
    const stem = dot > 0 ? file.name.slice(0, dot) : file.name
    const extension = dot > 0 ? file.name.slice(dot) : ''
    let name = file.name
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${stem} (${n})${extension}`
    taken.add(name.toLowerCase())
    zip.file(name, file.data)
  }
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}
