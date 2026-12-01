// The product switcher in the header (overrides/partials/header.html): the lockup opens a list of AUSAXS and
// pyAUSAXS. Instant navigation replaces the switcher with each page, so the listeners sit on the document.
(() => {
  const SWITCHER = ".ausaxs-switcher";

  function parts(switcher) {
    return [switcher.querySelector("button"), switcher.querySelector(".ausaxs-switcher__list")];
  }

  function setOpen(switcher, open) {
    const [button, list] = parts(switcher);
    button.setAttribute("aria-expanded", String(open));
    list.hidden = !open;
  }

  function openSwitcher() {
    const switcher = document.querySelector(SWITCHER);
    return switcher && !parts(switcher)[1].hidden ? switcher : null;
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest(`${SWITCHER} > button`);
    const open = openSwitcher();
    if (button) {
      const switcher = button.parentElement;
      setOpen(switcher, switcher !== open);
      if (switcher !== open) switcher.querySelector('[aria-current="true"], a').focus();
    } else if (open && !open.contains(event.target)) {
      setOpen(open, false);
    } else if (open && event.target.closest("a")) {
      setOpen(open, false);
    }
  });

  document.addEventListener("keydown", (event) => {
    const open = openSwitcher();
    if (!open) return;
    const [button, list] = parts(open);
    if (event.key === "Escape") {
      setOpen(open, false);
      button.focus();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const links = [...list.querySelectorAll("a")];
      const i = links.indexOf(document.activeElement);
      const next = event.key === "ArrowDown" ? i + 1 : i - 1;
      links[(next + links.length) % links.length].focus();
      event.preventDefault();
    }
  });

  // close when the focus leaves the switcher, e.g. by Tab
  document.addEventListener("focusout", (event) => {
    const open = openSwitcher();
    if (open && open.contains(event.target) && !open.contains(event.relatedTarget)) setOpen(open, false);
  });
})();
