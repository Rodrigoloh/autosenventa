import { ImageResponse } from "next/og";

// Genérica a propósito: nunca el código, el número ni el auto (el link se comparte por Messenger y WhatsApp).
export const alt = "Tienes una invitación a DRVN";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#12110F", color: "#ECE6DA" }}>
      <div style={{ display: "flex", width: 120, height: 120, border: "6px solid #ECE6DA", borderRadius: 18, alignItems: "center", justifyContent: "center", fontSize: 38, letterSpacing: 6 }}>DRVN</div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 28, letterSpacing: 6, color: "#EC8340", textTransform: "uppercase" }}>Invitación</div>
        <div style={{ fontSize: 88, lineHeight: 1, letterSpacing: -3, marginTop: 20 }}>Tienes una invitación a DRVN.</div>
      </div>
    </div>,
    size,
  );
}
