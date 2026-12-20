// Простой WYSIWYG-редактор для полей вопросов/ответов.
// Использование: attachEditor(element, { onUpload })
function attachEditor(el, opts = {}) {
  if (el.dataset.editorAttached) return;
  el.dataset.editorAttached = "1";
  el.contentEditable = "true";
  el.classList.add("editor-surface");

  const bar = document.createElement("div");
  bar.className = "editor-bar";
  bar.innerHTML = `
    <button type="button" class="btn btn-ghost" data-act="img" title="Вставить картинку">🖼 Картинка</button>
    <button type="button" class="btn btn-ghost" data-act="clear" title="Очистить">✕ Очистить</button>
    <span class="muted" data-role="status"></span>
  `;
  el.parentNode.insertBefore(bar, el);

  const status = bar.querySelector('[data-role="status"]');
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/*";
  fileInput.style.display = "none";
  bar.appendChild(fileInput);

  bar.querySelector('[data-act="img"]').onclick = () => fileInput.click();
  bar.querySelector('[data-act="clear"]').onclick = () => {
    el.innerHTML = "";
    el.focus();
  };

  fileInput.onchange = async () => {
    const file = fileInput.files[0];
    if (!file) return;
    status.textContent = "Загрузка…";
    try {
      const url = await opts.onUpload(file);
      insertImage(el, url);
      status.textContent = "";
    } catch (e) {
      status.textContent = "Ошибка: " + e.message;
    }
    fileInput.value = "";
  };

  el.addEventListener("paste", async (e) => {
    const items = e.clipboardData?.items || [];
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) continue;
        status.textContent = "Загрузка…";
        try {
          const url = await opts.onUpload(file);
          insertImage(el, url);
          status.textContent = "";
        } catch (err) {
          status.textContent = "Ошибка: " + err.message;
        }
        return;
      }
    }
  });
}

function insertImage(el, url) {
  const img = document.createElement("img");
  img.src = url;
  img.className = "editor-img";
  img.alt = "";
  const sel = window.getSelection();
  if (sel.rangeCount) {
    const range = sel.getRangeAt(0);
    range.deleteContents();
    range.insertNode(img);
    range.setStartAfter(img);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
  } else {
    el.appendChild(img);
  }
}
