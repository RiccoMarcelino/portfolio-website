import ReactDOM from "react-dom/client"
import App from "./App"
import "./index.css"

// No StrictMode. It double-invokes every effect, and the two effects here that
// own a WebGL context — the vortex and the splat viewer — answer that by
// opening a second context and force-losing the first while the splat
// renderer's static WASM and workers are still coming up. Browsers cap live
// contexts, so the cost is real and the benefit here is nil: the effects it
// exists to catch are third-party ones we cannot make idempotent anyway.
ReactDOM.createRoot(document.getElementById("root")!).render(<App />)
