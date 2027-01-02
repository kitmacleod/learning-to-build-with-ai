// Lets the owner put the projects in order, then opens a GitHub issue holding the new
// order. The workflow in .github/workflows/order.yml turns that issue into order.yml.
(() => {
  const list = document.getElementById("arrange");
  const save = document.getElementById("save");
  const said = document.getElementById("said");
  const rows = () => [...list.children];
  const ids = () => rows().map((r) => r.dataset.id);
  const start = rows();
  const before = ids().join();

  const update = (moved) => {
    rows().forEach((r, i) => r.querySelector("input").value = i + 1);
    const changed = ids().join() !== before;
    save.classList.toggle("disabled", !changed);
    save.setAttribute("aria-disabled", String(!changed));
    const query = new URLSearchParams({
      title: "Set the card order",
      body: `${ids().map((id) => `- ${id}`).join("\n")}\n`,
    });
    save.href = `${save.href.split("?")[0]}?${query}`;
    said.textContent = !changed ? "No changes yet." : moved
      ? `${moved.querySelector(".name").textContent.trim()} is now number ${rows().indexOf(moved) + 1}. Not saved yet.`
      : "Not saved yet.";
  };
  const moveTo = (row, place) => {
    const others = rows().filter((r) => r !== row);
    list.insertBefore(row, others[Math.min(Math.max(place, 0), others.length)] ?? null);
    update(row);
  };

  list.addEventListener("click", (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    const row = button.closest("li");
    moveTo(row, rows().indexOf(row) + Number(button.dataset.step));
    button.focus();
  });
  list.addEventListener("change", (e) => moveTo(e.target.closest("li"), (parseInt(e.target.value) || 1) - 1));
  let held = null;
  list.addEventListener("dragstart", (e) => { held = e.target.closest("li"); held.classList.add("held"); });
  list.addEventListener("dragover", (e) => {
    const over = e.target.closest("li");
    if (!held) return;
    e.preventDefault();
    if (over && over !== held) moveTo(held, rows().indexOf(over));
  });
  list.addEventListener("dragend", () => { held?.classList.remove("held"); held = null; });
  document.getElementById("undo").addEventListener("click", () => { list.append(...start); update(); });
  save.addEventListener("click", (e) => { if (save.classList.contains("disabled")) e.preventDefault(); });
  update();
})();
