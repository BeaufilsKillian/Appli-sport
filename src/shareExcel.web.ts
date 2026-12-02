const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export async function shareExcel(name: string, content: Uint8Array<ArrayBuffer>) {
  const file = new File([content], name, { type: MIME });
  // Appel immédiat depuis le second bouton : conserver l'activation utilisateur iOS.
  if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      // Si le navigateur refuse ce format, conserver le téléchargement de secours.
    }
  }
  const url = URL.createObjectURL(file), link = document.createElement('a');
  link.href = url; link.download = name;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
