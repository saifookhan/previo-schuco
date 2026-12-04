import { Download } from './icons'

/**
 * A download link to one of the export routes (an Excel file, or a zip of them). A plain link: the browser sends the
 * session cookie and saves the file the route answers with.
 */
export const ExportButton = ({ href, label, className = 'btn o' }: { href: string; label: string; className?: string }) => (
  <a className={className} href={href} download>
    <Download size={15} />
    {label}
  </a>
)

/** `ExportButton` for a list of ids, sent as a form POST (a long list would not fit in a link). */
export const ExportIdsButton = ({ action, ids, label, className = 'btn o' }: { action: string; ids: string[]; label: string; className?: string }) => (
  <form method="post" action={action} style={{ display: 'contents' }}>
    <input type="hidden" name="ids" value={ids.join(',')} />
    <button type="submit" className={className}>
      <Download size={15} />
      {label}
    </button>
  </form>
)
