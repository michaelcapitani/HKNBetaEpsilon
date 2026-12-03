import QRCode from "qrcode";

export function buildShiftCheckinUrl(
  origin: string,
  eventId: string,
  shiftId: string,
  code: string
): string {
  const base = origin.replace(/\/+$/, "");
  const params = new URLSearchParams({
    shift: shiftId,
    checkin: code.trim().toUpperCase(),
  });
  return `${base}/events/${eventId}?${params.toString()}`;
}

export async function generateQrDataUrl(
  content: string,
  width = 360
): Promise<string> {
  return QRCode.toDataURL(content, {
    errorCorrectionLevel: "M",
    margin: 3,
    width,
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
}

export async function generateQrSvg(content: string): Promise<string> {
  return QRCode.toString(content, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 3,
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
}
