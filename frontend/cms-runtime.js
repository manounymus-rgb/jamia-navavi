(() => {
  "use strict";

  const pageName = (() => {
    const part = location.pathname.split("/").filter(Boolean).pop();
    return !part || part === "/" ? "index.html" : part.endsWith(".html") ? part : `${part}.html`;
  })();
  const editorMode = new URLSearchParams(location.search).get("cms-editor") === "1";
  const defaultContent = { version: 1, theme: {}, pages: {} };
  let content = defaultContent;
  let textNodes = [];
  let imageElements = [];
  let linkElements = [];

  const elementPath = (element) => {
    const parts = [];
    let current = element;
    while (current && current !== document.body) {
      let index = 1;
      let sibling = current.previousElementSibling;
      while (sibling) {
        if (sibling.tagName === current.tagName) index++;
        sibling = sibling.previousElementSibling;
      }
      parts.unshift(`${current.tagName.toLowerCase()}[${index}]`);
      current = current.parentElement;
    }
    return parts.join("/");
  };

  const textId = (node) => {
    const parent = node.parentElement;
    const childIndex = Array.prototype.indexOf.call(parent.childNodes, node);
    return `${pageName}:text:${elementPath(parent)}:${childIndex}`;
  };

  const imageId = (image) => `${pageName}:image:${elementPath(image)}`;
  const linkId = (link) => `${pageName}:link:${elementPath(link)}`;
  const containerId = (container) => `${pageName}:container:${elementPath(container)}`;

  const getTextNodes = () => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const tag = node.parentElement?.tagName;
        if (["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(tag)) return NodeFilter.FILTER_REJECT;
        return node.nodeValue && node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    return nodes;
  };

  const refreshMaps = () => {
    textNodes = getTextNodes();
    for (const node of textNodes) node.parentElement.dataset.cmsTextId = textId(node);
    imageElements = [...document.querySelectorAll("img")];
    for (const image of imageElements) {
      if (!image.dataset.cmsAddedId) image.dataset.cmsImageId = imageId(image);
    }
    linkElements = [...document.querySelectorAll("a[href]")];
    for (const link of linkElements) link.dataset.cmsLinkId = linkId(link);
  };

  const findById = (selector, id) => {
    for (const element of document.querySelectorAll(selector)) {
      if (element.dataset.cmsTextId === id || element.dataset.cmsImageId === id ||
          element.dataset.cmsAddedId === id || element.dataset.cmsLinkId === id) return element;
    }
    return null;
  };

  const findContainer = (id) => {
    for (const element of document.querySelectorAll("body *")) {
      if (containerId(element) === id) return element;
    }
    return null;
  };

  const applyTheme = (theme = {}) => {
    const fields = {
      primary: "--teal", deep: "--deep", dark: "--dark", gold: "--gold",
      goldlight: "--goldlight", paper: "--paper", shell: "--shell",
      ink: "--ink", muted: "--muted"
    };
    for (const [key, variable] of Object.entries(fields)) {
      if (typeof theme[key] === "string" && /^#[0-9a-f]{6}$/i.test(theme[key])) {
        document.documentElement.style.setProperty(variable, theme[key]);
      }
    }
  };

  const applyPage = (nextContent) => {
    content = nextContent || defaultContent;
    refreshMaps();
    applyTheme(content.theme);
    const page = content.pages?.[pageName] || {};
    if (typeof page.title === "string" && page.title.trim()) document.title = page.title;
    if (typeof page.description === "string") {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement("meta");
        meta.name = "description";
        document.head.append(meta);
      }
      meta.content = page.description;
    }
    for (const node of textNodes) {
      const value = page.texts?.[textId(node)];
      if (typeof value === "string") node.nodeValue = value;
    }
    for (const image of imageElements) {
      const id = image.dataset.cmsAddedId || image.dataset.cmsImageId;
      const value = page.images?.[id];
      if (value?.src) image.src = value.src;
      if (typeof value?.alt === "string") image.alt = value.alt;
    }
    for (const link of linkElements) {
      const value = page.links?.[link.dataset.cmsLinkId];
      if (typeof value === "string") link.href = value;
    }
    for (const image of document.querySelectorAll("[data-cms-added='true']")) image.remove();
    for (const [id, images] of Object.entries(page.addedImages || {})) {
      const target = findContainer(id);
      if (!target || !Array.isArray(images)) continue;
      for (const [index, spec] of images.entries()) {
        const image = document.createElement("img");
        image.src = spec.src;
        image.alt = spec.alt || "";
        image.loading = "lazy";
        image.decoding = "async";
        image.dataset.cmsAdded = "true";
        image.dataset.cmsAddedId = spec.id || `${id}:added:${index}`;
        image.dataset.cmsImageId = image.dataset.cmsAddedId;
        target.append(image);
      }
    }
    refreshMaps();
  };

  const loadContent = async () => {
    try {
      const response = await fetch("/api/cms?mode=content", { cache: "no-store", credentials: "same-origin" });
      if (!response.ok) throw new Error("CMS API unavailable");
      return await response.json();
    } catch {
      const response = await fetch("/jamia-cms.json", { cache: "no-store" });
      if (!response.ok) return defaultContent;
      return await response.json();
    }
  };

  const getSnapshot = () => {
    refreshMaps();
    const texts = textNodes.map((node) => ({
      id: textId(node), text: node.nodeValue, tag: node.parentElement.tagName.toLowerCase()
    }));
    const images = imageElements.map((image) => ({
      id: image.dataset.cmsAddedId || image.dataset.cmsImageId,
      src: image.currentSrc || image.src,
      alt: image.alt,
      containerId: containerId(image.parentElement),
      added: image.dataset.cmsAdded === "true"
    }));
    const links = linkElements.map((link) => ({
      id: link.dataset.cmsLinkId, href: link.href, text: link.textContent.trim()
    }));
    const containerMap = new Map();
    for (const image of imageElements) {
      const parent = image.parentElement;
      const id = containerId(parent);
      if (!containerMap.has(id)) {
        containerMap.set(id, {
          id,
          label: parent.className || parent.tagName.toLowerCase(),
          imageCount: 0
        });
      }
      containerMap.get(id).imageCount++;
    }
    return {
      page: pageName,
      title: document.title,
      description: document.querySelector('meta[name="description"]')?.content || "",
      texts,
      images,
      links,
      containers: [...containerMap.values()]
    };
  };

  const setText = (id, value) => {
    refreshMaps();
    for (const node of textNodes) {
      if (textId(node) === id) {
        node.nodeValue = value;
        return true;
      }
    }
    return false;
  };

  const setImage = (id, spec) => {
    refreshMaps();
    const image = findById("img", id);
    if (!image) return false;
    if (typeof spec.src === "string") image.src = spec.src;
    if (typeof spec.alt === "string") image.alt = spec.alt;
    return true;
  };

  const setLink = (id, href) => {
    refreshMaps();
    const link = findById("a[href]", id);
    if (!link) return false;
    link.href = href;
    return true;
  };

  const addImage = (id, spec) => {
    const target = findContainer(id);
    if (!target) return null;
    const image = document.createElement("img");
    image.src = spec.src;
    image.alt = spec.alt || "";
    image.loading = "lazy";
    image.decoding = "async";
    image.dataset.cmsAdded = "true";
    image.dataset.cmsAddedId = spec.id;
    image.dataset.cmsImageId = spec.id;
    target.append(image);
    refreshMaps();
    return spec.id;
  };

  const removeAdded = (id) => {
    const image = findById("img", id);
    if (image?.dataset.cmsAdded === "true") {
      image.remove();
      refreshMaps();
      return true;
    }
    return false;
  };

  const ready = loadContent().then(applyPage);
  window.cmsRuntime = {
    ready,
    pageName,
    getSnapshot,
    setText,
    setImage,
    setLink,
    addImage,
    removeAdded,
    applyContent: applyPage
  };
})();
