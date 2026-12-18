(function () {
  "use strict";

  const products = {
    tee: { name: "Logo T-paita", price: 24.9, sizeId: "size-tee" },
    hoodie: { name: "Logo-huppari", price: 54.9, sizeId: "size-hoodie" },
    "tee-white": { name: "Logo T-paita — vaalea", price: 24.9, sizeId: "size-tee-white" },
    jersey: { name: "Miau clan. pelipaita", price: 44.9, sizeId: "size-jersey" }
  };
  const cart = [];
  const formatter = new Intl.NumberFormat("fi-FI", { style: "currency", currency: "EUR" });

  function totals() {
    const subtotal = cart.reduce(function (sum, item) {
      return sum + products[item.id].price * item.quantity;
    }, 0);
    const shipping = subtotal === 0 || subtotal >= 75 ? 0 : 4.9;
    return { subtotal: subtotal, shipping: shipping, total: subtotal + shipping };
  }

  function textElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    return element;
  }

  function init(root) {
    const count = root.querySelector("#cartCount");
    const cartDialog = root.querySelector("#cartDialog");
    const checkoutDialog = root.querySelector("#checkoutDialog");
    const cartContent = root.querySelector("#cartContent");
    const checkoutForm = root.querySelector("#checkoutForm");
    const checkoutSummary = root.querySelector("#checkoutSummary");
    const orderSuccess = root.querySelector("#orderSuccess");
    if (!count || !cartDialog || !checkoutDialog || !cartContent || !checkoutForm) {
      throw new Error("Kaupan tarvittavia osia ei löytynyt.");
    }

    function renderCart() {
      count.textContent = String(cart.reduce(function (sum, item) {
        return sum + item.quantity;
      }, 0));
      cartContent.replaceChildren();
      if (!cart.length) {
        cartContent.appendChild(textElement("p", "cart-empty", "Kori on vielä tyhjä. Valitse mallistosta tuote ja lisää se koriin."));
        return;
      }

      const lines = document.createElement("div");
      lines.className = "cart-lines";
      cart.forEach(function (item, index) {
        const product = products[item.id];
        const row = document.createElement("div");
        row.className = "cart-line";
        const info = document.createElement("div");
        info.append(
          textElement("div", "cart-line-name", product.name),
          textElement("div", "cart-line-meta", "Koko " + item.size + " · " + formatter.format(product.price) + " / kpl")
        );
        const controls = document.createElement("div");
        controls.className = "cart-line-controls";
        [
          { action: "decrease", text: "−", label: "Vähennä tuotetta" },
          { action: "increase", text: "+", label: "Lisää tuotetta" }
        ].forEach(function (control) {
          const button = textElement("button", "quantity-button", control.text);
          button.type = "button";
          button.dataset.cartAction = control.action;
          button.dataset.index = String(index);
          button.setAttribute("aria-label", control.label);
          controls.appendChild(button);
        });
        controls.insertBefore(textElement("span", "", String(item.quantity)), controls.lastChild);
        const remove = textElement("button", "cart-remove", "Poista");
        remove.type = "button";
        remove.dataset.cartAction = "remove";
        remove.dataset.index = String(index);
        row.append(info, controls, remove);
        lines.appendChild(row);
      });

      const sum = totals();
      const totalList = document.createElement("div");
      totalList.className = "cart-totals";
      [
        ["Välisummaa", formatter.format(sum.subtotal), ""],
        ["Toimitus", sum.shipping ? formatter.format(sum.shipping) : "Maksuton", ""],
        ["Yhteensä", formatter.format(sum.total), " total-row--grand"]
      ].forEach(function (line) {
        const row = document.createElement("div");
        row.className = "total-row" + line[2];
        row.append(textElement("span", "", line[0]), textElement("span", "", line[1]));
        totalList.appendChild(row);
      });
      const checkout = textElement("button", "checkout-button cart-checkout", "Siirry kassalle");
      checkout.id = "goToCheckout";
      checkout.type = "button";
      checkout.addEventListener("click", openCheckout);
      cartContent.append(lines, totalList, checkout);
    }

    function openCheckout() {
      if (!cart.length) return;
      const sum = totals();
      const quantity = cart.reduce(function (total, item) {
        return total + item.quantity;
      }, 0);
      checkoutSummary.replaceChildren(
        textElement("strong", "", quantity + " tuotetta"),
        document.createTextNode(" · Välisummaa " + formatter.format(sum.subtotal) + " · toimitus " + (sum.shipping ? formatter.format(sum.shipping) : "maksuton")),
        document.createElement("br"),
        textElement("strong", "", "Yhteensä " + formatter.format(sum.total))
      );
      cartDialog.close();
      checkoutDialog.showModal();
    }

    root.querySelectorAll("[data-add]").forEach(function (button) {
      button.addEventListener("click", function () {
        const id = button.dataset.add;
        const product = products[id];
        const size = root.querySelector("#" + product.sizeId).value;
        const item = cart.find(function (line) {
          return line.id === id && line.size === size;
        });
        if (item) item.quantity += 1;
        else cart.push({ id: id, size: size, quantity: 1 });
        renderCart();
        document.dispatchEvent(new CustomEvent("miau:toast", { detail: "Tuote lisätty ostoskoriin." }));
        button.textContent = "Lisätty koriin";
        window.setTimeout(function () {
          if (button.isConnected) button.textContent = "Lisää koriin";
        }, 1100);
      });
    });

    root.querySelector("#openCart").addEventListener("click", function () {
      renderCart();
      cartDialog.showModal();
    });
    cartContent.addEventListener("click", function (event) {
      const button = event.target.closest("[data-cart-action]");
      if (!button) return;
      const index = Number(button.dataset.index);
      const item = cart[index];
      if (!item) return;
      if (button.dataset.cartAction === "increase") item.quantity += 1;
      else if (button.dataset.cartAction === "decrease") item.quantity -= 1;
      if (button.dataset.cartAction === "remove" || item.quantity < 1) cart.splice(index, 1);
      renderCart();
    });
    root.querySelectorAll("[data-close]").forEach(function (button) {
      button.addEventListener("click", function () {
        root.querySelector("#" + button.dataset.close).close();
      });
    });
    checkoutForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!checkoutForm.reportValidity()) return;
      const orderNumber = String(Date.now()).slice(-6);
      checkoutForm.hidden = true;
      orderSuccess.hidden = false;
      orderSuccess.replaceChildren(
        textElement("span", "success-icon", "✓"),
        textElement("h3", "", "Kiitos tilauksesta!"),
        textElement("p", "", "Tilausnumero MC-" + orderNumber)
      );
      const continueButton = textElement("button", "checkout-button", "Jatka ostoksia");
      continueButton.type = "button";
      continueButton.addEventListener("click", function () {
        checkoutDialog.close();
        checkoutForm.reset();
        checkoutForm.hidden = false;
        orderSuccess.hidden = true;
      });
      orderSuccess.appendChild(continueButton);
      cart.splice(0, cart.length);
      renderCart();
    });
    renderCart();
  }

  window.MiauShop = { init: init };
})();
