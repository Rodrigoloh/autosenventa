// Local, fuera de Git: misma configuración con más espera para una máquina cargada.
import base from "./playwright.config";
export default { ...base, expect: { ...base.expect, timeout: 30_000 } };
