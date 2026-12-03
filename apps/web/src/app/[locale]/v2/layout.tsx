import './v2.css'

/**
 * The client's new design system (/v2/...), next to the current app until it replaces it. The signed-in layouts
 * hold the AuthProvider, so it mounts after a sign-in instead of keeping the signed-out page's empty session.
 */
const V2Layout = ({ children }: { children: React.ReactNode }) => children

export default V2Layout
