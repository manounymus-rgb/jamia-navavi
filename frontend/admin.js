(() => {
  "use strict";

  const API = "/api/cms";
  const pages = [
    "index.html", "about.html", "admissions.html", "alumni.html", "campus.html",
    "contact.html", "convocation.html", "courses.html", "gallery.html", "global.html",
    "institutions.html", "news.html", "privacy-policy.html", "programmes-2026.html",
    "programmes.html", "projects.html", "registration.html", "support.html",
    "terms-of-service.html"
  ];
  const themeFields = [
    ["primary", "Primary teal"], ["deep", "Deep teal"], ["dark", "Dark teal"],
    ["gold", "Gold"], ["goldlight", "Light gold"], ["paper", "Paper"],
    ["shell", "Page shell"], ["ink", "Text"], ["muted", "Muted text"]
  ];
  const defaultTheme = {
    primary: "#07595b", deep: "#083a3c", dark: "#092e31", gold: "#b18a43",
    goldlight: "#e8c77e", paper: "#f7f5ee", shell: "#ece9df",
    ink: "#173333", muted: "#526561"
  };
  const state = { content: { version: 1, theme: {}, pages: {} }, page: "index.html", snapshot: null };
  const $ = (id) => document.getElementById(id);
  const loginScreen = $("loginScreen");
  const adminShell = $("adminShell");
  const frame = $("previewFrame");
  let toastTimer = 0;

  const toast = (message) => {
    clearTimeout(toastTimer);
    $("toast").textContent = message;
    $("toast").classList.add("show");
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2600);
  };

  const request = async (url, options = {}) => {
    const response = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    let data;
    try { data = await response.json(); } catch { data = {}; }
    if (!response.ok) throw new Error(data.message || "Request failed");
    return data;
  };

  const pageContent = () => {
    state.content.pages[state.page] ||= {
      texts: {}, images: {}, links: {}, addedImages: {}, title: "", description: ""
    };
    return state.content.pages[state.page];
  };

  const createCard = (label) => {
    const card = document.createElement("div");
    card.className = "editor-card";
    const meta = document.createElement("div");
    meta.className = "card-meta";
    const strong = document.createElement("strong");
    strong.textContent = label;
    meta.append(strong);
    card.append(meta);
    return card;
  };

  const renderTexts = () => {
    const list = $("textList");
    list.replaceChildren();
    const query = $("textSearch").value.trim().toLowerCase();
    const items = state.snapshot?.texts || [];
    const filtered = items.filter((item) => item.text.toLowerCase().includes(query));
    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "No matching text found.";
      list.append(empty);
      return;
    }
    for (const item of filtered) {
      const card = createCard(`${item.tag} · text`);
      const textarea = document.createElement("textarea");
      textarea.rows = 3;
      textarea.value = pageContent().texts[item.id] ?? item.text;
      textarea.addEventListener("input", () => {
        pageContent().texts[item.id] = textarea.value;
        frame.contentWindow.cmsRuntime.setText(item.id, textarea.value);
        $("saveState").textContent = "Unsaved changes";
      });
      card.append(textarea);
      list.append(card);
    }
  };

  const readFile = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const uploadFile = async (file) => {
    const dataUrl = await readFile(file);
    const result = await request(API, {
      method: "POST",
      body: JSON.stringify({ action: "upload", dataUrl })
    });
    return result.url;
  };

  const imagePicker = (callback) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp,image/avif";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      $("saveState").textContent = "Uploading image…";
      try {
        const url = await uploadFile(file);
        await callback(url);
        $("saveState").textContent = "Unsaved changes";
        toast("Image uploaded");
      } catch (error) {
        toast(error.message);
      }
    });
    input.click();
  };

  const renderImages = () => {
    const containers = $("containerList");
    const list = $("imageList");
    containers.replaceChildren();
    list.replaceChildren();
    const snapshotContainers = state.snapshot?.containers || [];
    if (!snapshotContainers.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "No image sections found.";
      containers.append(empty);
    }
    for (const container of snapshotContainers) {
      const card = createCard(container.label);
      const meta = card.querySelector(".card-meta");
      const count = document.createElement("span");
      count.textContent = `${container.imageCount} image${container.imageCount === 1 ? "" : "s"}`;
      meta.append(count);
      const actions = document.createElement("div");
      actions.className = "card-actions";
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Add image";
      button.addEventListener("click", () => imagePicker(async (src) => {
        const id = `added-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const spec = { id, src, alt: "" };
        pageContent().addedImages[container.id] ||= [];
        pageContent().addedImages[container.id].push(spec);
        frame.contentWindow.cmsRuntime.addImage(container.id, spec);
        state.snapshot = frame.contentWindow.cmsRuntime.getSnapshot();
        renderImages();
      }));
      actions.append(button);
      card.append(actions);
      containers.append(card);
    }

    const images = state.snapshot?.images || [];
    if (!images.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "No images found.";
      list.append(empty);
      return;
    }
    for (const item of images) {
      const card = createCard(item.added ? "Added image" : "Public image");
      const addedSpec = item.added
        ? Object.values(pageContent().addedImages).flat().find((spec) => spec.id === item.id)
        : null;
      const thumb = document.createElement("img");
      thumb.className = "image-thumb";
      thumb.src = item.src;
      thumb.alt = "";
      card.append(thumb);
      const srcLabel = document.createElement("label");
      srcLabel.textContent = "Image URL";
      const srcInput = document.createElement("input");
      srcInput.value = addedSpec?.src || pageContent().images[item.id]?.src || item.src;
      srcLabel.append(srcInput);
      const altLabel = document.createElement("label");
      altLabel.textContent = "Alt text";
      const altInput = document.createElement("input");
      altInput.value = addedSpec?.alt ?? pageContent().images[item.id]?.alt ?? item.alt;
      altLabel.append(altInput);
      const update = () => {
        pageContent().images[item.id] = { src: srcInput.value, alt: altInput.value };
        if (addedSpec) {
          addedSpec.src = srcInput.value;
          addedSpec.alt = altInput.value;
        }
        frame.contentWindow.cmsRuntime.setImage(item.id, pageContent().images[item.id]);
        $("saveState").textContent = "Unsaved changes";
      };
      srcInput.addEventListener("input", update);
      altInput.addEventListener("input", update);
      const actions = document.createElement("div");
      actions.className = "card-actions";
      const upload = document.createElement("button");
      upload.type = "button";
      upload.textContent = "Upload replacement";
      upload.addEventListener("click", () => imagePicker(async (src) => {
        srcInput.value = src;
        update();
      }));
      actions.append(upload);
      card.append(srcLabel, altLabel, actions);
      list.append(card);
    }
  };

  const renderLinks = () => {
    const list = $("linkList");
    list.replaceChildren();
    const links = state.snapshot?.links || [];
    if (!links.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "No links found.";
      list.append(empty);
      return;
    }
    for (const item of links) {
      const card = createCard(item.text || "Link");
      const input = document.createElement("input");
      input.value = pageContent().links[item.id] ?? item.href;
      input.addEventListener("input", () => {
        pageContent().links[item.id] = input.value;
        frame.contentWindow.cmsRuntime.setLink(item.id, input.value);
        $("saveState").textContent = "Unsaved changes";
      });
      card.append(input);
      list.append(card);
    }
  };

  const renderSettings = () => {
    const page = pageContent();
    $("pageTitle").value = page.title || state.snapshot?.title || "";
    $("pageDescription").value = page.description || state.snapshot?.description || "";
  };

  const renderTheme = () => {
    const fields = $("themeFields");
    fields.replaceChildren();
    for (const [key, label] of themeFields) {
      const row = document.createElement("label");
      row.className = "theme-color";
      row.textContent = label;
      const input = document.createElement("input");
      input.type = "color";
      input.value = state.content.theme[key] || defaultTheme[key];
      input.addEventListener("input", () => {
        state.content.theme[key] = input.value;
        frame.contentWindow.cmsRuntime.applyContent(state.content);
        $("saveState").textContent = "Unsaved changes";
      });
      row.append(input);
      fields.append(row);
    }
  };

  const renderPageList = () => {
    const list = $("pageList");
    list.replaceChildren();
    for (const page of pages) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `page-button${page === state.page ? " active" : ""}`;
      button.textContent = page === "index.html" ? "Home" : page.replace(".html", "").replaceAll("-", " ");
      button.addEventListener("click", () => selectPage(page));
      list.append(button);
    }
    $("pageCount").textContent = pages.length;
  };

  const waitForRuntime = () => new Promise((resolve, reject) => {
    let attempts = 0;
    const timer = setInterval(() => {
      attempts++;
      if (frame.contentWindow?.cmsRuntime) {
        clearInterval(timer);
        frame.contentWindow.cmsRuntime.ready.then(resolve).catch(reject);
      } else if (attempts > 80) {
        clearInterval(timer);
        reject(new Error("Preview did not load"));
      }
    }, 50);
  });

  const loadPreview = async () => {
    $("saveState").textContent = "Loading preview…";
    frame.src = `/${state.page}?cms-editor=1&v=${Date.now()}`;
    try {
      await waitForRuntime();
      state.snapshot = frame.contentWindow.cmsRuntime.getSnapshot();
      renderTexts();
      renderImages();
      renderLinks();
      renderSettings();
      $("saveState").textContent = "Ready";
    } catch (error) {
      $("saveState").textContent = "Preview error";
      toast(error.message);
    }
  };

  const selectPage = async (page) => {
    state.page = page;
    renderPageList();
    $("currentPageTitle").textContent = page === "index.html" ? "Home page" : page.replace(".html", "");
    $("openPublicPage").href = `/${page}`;
    await loadPreview();
  };

  const loadContent = async () => {
    try {
      const data = await request(`${API}?mode=content`);
      state.content = data;
    } catch {
      const response = await fetch("/jamia-cms.json", { cache: "no-store" });
      state.content = response.ok ? await response.json() : { version: 1, theme: {}, pages: {} };
    }
    state.content.theme ||= {};
    state.content.pages ||= {};
  };

  const showAdmin = async () => {
    loginScreen.hidden = true;
    adminShell.hidden = false;
    await loadContent();
    renderPageList();
    renderTheme();
    await selectPage(state.page);
  };

  const checkSession = async () => {
    try {
      await request(`${API}?mode=session`);
      await showAdmin();
    } catch {
      loginScreen.hidden = false;
      adminShell.hidden = true;
    }
  };

  $("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    $("loginError").textContent = "";
    try {
      await request(API, {
        method: "POST",
        body: JSON.stringify({ action: "login", password: $("password").value })
      });
      await showAdmin();
    } catch (error) {
      $("loginError").textContent = error.message;
    }
  });

  $("logoutButton").addEventListener("click", async () => {
    try {
      await request(API, { method: "POST", body: JSON.stringify({ action: "logout" }) });
    } finally {
      location.reload();
    }
  });

  $("saveButton").addEventListener("click", async () => {
    pageContent().title = $("pageTitle").value;
    pageContent().description = $("pageDescription").value;
    $("saveState").textContent = "Saving…";
    try {
      await request(API, {
        method: "POST",
        body: JSON.stringify({ action: "save", content: state.content })
      });
      $("saveState").textContent = "Saved";
      toast("Changes saved");
    } catch (error) {
      $("saveState").textContent = "Save failed";
      toast(error.message);
    }
  });

  $("textSearch").addEventListener("input", renderTexts);
  document.querySelectorAll(".editor-tabs button").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".editor-tabs button").forEach((item) => item.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      const panel = button.dataset.tab === "theme" ? "themePanel" : `${button.dataset.tab}Panel`;
      $(panel)?.classList.add("active");
    });
  });
  document.querySelectorAll(".nav-button").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".nav-button").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      document.querySelectorAll(".tab-panel").forEach((item) => item.classList.remove("active"));
      if (button.dataset.panel === "theme") $("themePanel").classList.add("active");
      else $("textPanel").classList.add("active");
    });
  });
  document.querySelectorAll(".viewport-buttons button").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".viewport-buttons button").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      frame.className = button.dataset.width === "desktop" ? "" : button.dataset.width;
    });
  });

  checkSession();
})();
