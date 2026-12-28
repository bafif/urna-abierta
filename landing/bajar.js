// The download buttons bring the file for the visitor's computer, from the last version published. Without this
// script, on a phone or on a Mac, whose chip a browser does not tell, they lead to the page with every file.
(() => {
  const agente = navigator.userAgent;
  const sistema = /Windows/.test(agente) ? 'windows' : /Linux (x86_64|amd64)/.test(agente) && !/Android|CrOS/.test(agente) ? 'linux' : null;
  if (!sistema) return;
  const ARCHIVO = {
    instalador: { windows: 'urna-abierta-instalador-windows.exe', linux: 'urna-abierta-instalador-linux-x64.tar.gz' },
    lector: { windows: 'urna-abierta-lector-windows-x64.zip', linux: 'urna-abierta-lector-linux-x64.tar.gz' },
  };
  for (const boton of document.querySelectorAll('a[data-bajar]')) {
    boton.href = `${boton.href.replace(/\/$/, '')}/download/${ARCHIVO[boton.dataset.bajar][sistema]}`;
  }
})();
