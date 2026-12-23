// Filters the cards, table rows and blocks together, and switches the view.
(() => {
  const form = document.getElementById("filters");
  if (!form) return;
  const cards = [...document.querySelectorAll(".card-project")];
  const rows = new Map(
    [...document.querySelectorAll(".projects-table tbody tr")].map((r) => [r.dataset.id, r]),
  );
  const blocks = new Map(
    [...document.querySelectorAll(".pile li")].map((b) => [b.dataset.for, b]),
  );
  const count = document.getElementById("count");

  const update = () => {
    const f = new FormData(form);
    let shown = 0;
    for (const card of cards) {
      const { id, type, access, uses } = card.dataset;
      const match = (!f.get("type") || f.get("type") === type) &&
        (!f.get("access") || f.get("access") === access) &&
        (!f.get("uses") || JSON.parse(uses).includes(f.get("uses")));
      card.hidden = !match;
      rows.get(id).hidden = !match;
      blocks.get(id).classList.toggle("dim", !match);
      if (match) shown++;
    }
    count.textContent = shown === 0
      ? "No projects match. Choose a different type, access or tool."
      : `${shown} ${shown === 1 ? "project" : "projects"}`;
    const table = f.get("view") === "table";
    document.getElementById("view-cards").hidden = table;
    document.getElementById("view-table").hidden = !table || shown === 0;
  };

  // A block links to its card, so make sure the card is on show first.
  document.querySelector(".pile").addEventListener("click", (e) => {
    if (!e.target.closest("a")) return;
    form.reset();
    update();
  });
  form.addEventListener("change", update);
  form.addEventListener("submit", (e) => e.preventDefault());
  form.hidden = false;
  update();
})();
