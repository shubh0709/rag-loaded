const drawer = document.getElementById("component-drawer");
const drawerTitle = document.getElementById("component-drawer-title");
const drawerBody = document.getElementById("component-drawer-body");
const details = new Map(
  [...document.querySelectorAll("template[data-component-detail]")].map((template) => [
    template.dataset.componentDetail,
    template,
  ]),
);
let opener = null;

for (const box of document.querySelectorAll(".flow-box[data-component]")) {
  box.addEventListener("click", () => {
    const template = details.get(box.dataset.component);
    if (!template) return;
    opener = box;
    drawerTitle.textContent = box.dataset.component;
    drawerBody.replaceChildren(template.content.cloneNode(true));
    drawer.showModal();
    drawerBody.scrollTop = 0;
    document.getElementById("component-drawer-close").focus();
  });
}

document.getElementById("component-drawer-close").addEventListener("click", () => drawer.close());
drawer.addEventListener("click", (event) => {
  if (event.target === drawer) drawer.close();
});
drawer.addEventListener("close", () => opener?.focus());
