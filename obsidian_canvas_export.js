// Get a copy of the canvas content element
let view = app.workspace.activeLeaf.view;
if (view.getViewType() !== "canvas") {
  throw new Error("The active view is not a canvas");
}
let content = view.contentEl.cloneNode(true);

// Helper function to safely remove elements without throwing errors
const removeEls = (selector) => {
  content.querySelectorAll(selector).forEach((el) => el.remove());
};

// --- 1. CLEAN UP UI ELEMENTS ---

// Safely remove buttons and clickable icons, skipping any that are part of a hyperlink
content.querySelectorAll("button, .clickable-icon").forEach((el) => {
  if (!el.closest('a')) {
    el.remove();
  }
});

// Remove specific Obsidian UI containers and artifacts
removeEls(".canvas-background");        // The background dots
removeEls(".canvas-card-menu");         // Card-specific context menus
removeEls(".canvas-controls");          // Zoom and help controls
removeEls(".canvas-menu");              // The main tool palette (Add card, etc.)
removeEls(".view-header");              // The tab header (if it sneaks in)
removeEls(".canvas-node-label");        // Image filenames
removeEls(".canvas-connection-points"); // The hover dots for connecting nodes

// --- 2. FIX LINKS & EMBEDS FOR STATIC EXPORT ---

// Convert Obsidian's JS-dependent links into standard HTML links
content.querySelectorAll("a").forEach((a) => {
  // Hunt for the URL in every possible attribute Obsidian uses
  let targetUrl = a.getAttribute("href") || a.getAttribute("data-href") || a.getAttribute("data-uri");
  
  if (targetUrl) {
    a.setAttribute("href", targetUrl);
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer");
  }
});

// Wake up iframes (for embedded websites, YouTube videos, or bookmark cards)
content.querySelectorAll("iframe").forEach((iframe) => {
  iframe.style.pointerEvents = "auto";
});

// --- 3. GENERATE HTML ---

// Get all the CSS, except for print styles
let allCSS = [...document.styleSheets]
  .map((styleSheet) =>
    [...styleSheet.cssRules]
      .map((rule) => rule.cssText)
      .filter((cssText) => !cssText.includes("@media print")) // No print styles
      .join("\n")
  )
  .join("\n");

// Global regex matches app:// followed by any characters except /
let pattern = /app:\/\/[^\/]*/g;

// Generate HTML & CSS. Remove any app:// prefixes from URLs.
let html = `
<!DOCTYPE HTML>
<html>
<head>
<style>
${allCSS}
/* Use exact colors for card backgrounds and bullets */
body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
/* Force hide scrollbars just in case */
::-webkit-scrollbar { display: none; }

/* OVERRIDE OBSIDIAN CANVAS CSS FOR STATIC EXPORT */
/* 1. Prevent the giant SVG arrows layer from blocking mouse clicks */
.canvas-edges, svg.canvas-edges {
    pointer-events: none !important; 
}

/* 2. Force EVERYTHING inside a card to be interactive */
.canvas-node, .canvas-node * {
    pointer-events: auto !important;
    user-select: text !important;
}

/* 3. Force links to be absolute top priority for clicks */
a, a.external-link, a.internal-link {
    cursor: pointer !important;
    position: relative !important;
    z-index: 1000 !important;
    text-decoration: underline !important; /* Ensure they are visually identifiable */
}
</style>
</head>
<body class="${document.querySelector("body").className}">
${content.outerHTML}
</body>
</html>`.replaceAll(pattern, "");

// --- 4. SAVE FILE ---

let filename = "canvas-export.html";
let existingFile = app.vault.getAbstractFileByPath(filename);
if (existingFile) {
  app.vault.delete(existingFile);
}
app.vault.create(filename, html);

console.log("Open this file in your browser and print to PDF:");
console.log(`${app.vault.adapter.basePath}/${filename}`);