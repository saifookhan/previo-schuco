import { kanit } from '../font'

/** The signed-out pages (sign in, reset and set password): no sidebar, just the design's frame. */
const V2AuthLayout = ({ children }: { children: React.ReactNode }) => <div className={`v2 r ${kanit.variable}`}>{children}</div>

export default V2AuthLayout
