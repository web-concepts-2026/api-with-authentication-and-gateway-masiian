const API_URL = "/api/products";
const TOKEN_KEY = "token";

const loginView = document.getElementById("login-view");
const mainView = document.getElementById("main-view");
const userPanel = document.getElementById("user-panel");
const userName = document.getElementById("user-name");
const logoutButton = document.getElementById("logout-button");
const loginForm = document.getElementById("login-form");
const loginInput = document.getElementById("login-input");
const passwordInput = document.getElementById("password-input");
const loginError = document.getElementById("login-error");

const productsElID = document.getElementById("products");
const page_info = document.querySelector(".page-info");

const [previousButton, nextButton] = document.querySelectorAll("#pagination button");

let page = 1;

function make(tag, className, text)
{
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
}

function createProduct(prod)
{
    const product = make("article", "product");
    if (prod.is_featured === 1)
    {
        product.classList.add("featured");
    }
    const image = make("div", "product-image");
    const body = make("div", "product-body");
    const price = make("p", "price");
    if (prod.sale_price != null)
    {
        const sale_percent = Math.round((1 - prod.sale_price / prod.price) * 100);
        image.append(make("span", "tag tag-sale", "-" + sale_percent + "%"));
        price.append(make("span", "old-price", "$" + prod.price), make("span", "sale", "$" + prod.sale_price));
    }
    else
    {
        price.textContent = "$" + prod.price;
    }

    const button = make("button", "btn btn-primary btn-sm", "Add to cart");
    const footer = make("div", "product-footer");
    footer.append(price, button);
    body.append(make("h2", "product-title", prod.name), make("p", "product-desc", prod.description),
        make("p", "product-meta", "★ " + prod.rating_average + " · In stock: " + prod.stock_quantity), footer);
    product.append(image, body);
    return product;
}

function decodePayload(token)
{
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(base64));
}

function showLogin()
{
    localStorage.removeItem(TOKEN_KEY);
    productsElID.replaceChildren();
    mainView.hidden = true;
    userPanel.hidden = true;
    loginView.hidden = false;
}

function showMain(token)
{
    let login;
    try
    {
        login = decodePayload(token).login;
    }
    catch
    {
        showLogin();
        return;
    }

    userName.textContent = login;
    loginView.hidden = true;
    mainView.hidden = false;
    userPanel.hidden = false;
    loadPage(1);
}

async function loadPage(num)
{
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token)
    {
        showLogin();
        return;
    }

    try
    {
        const response = await fetch(API_URL + "?page=" + num + "&limit=10", {
            headers: { Authorization: "Bearer " + token }
        });

        if (response.status === 401)
        {
            showLogin();
            return;
        }
        if (!response.ok)
        {
            throw new Error("Request failed: " + response.status);
        }

        const json = await response.json();

        const products = json.data.map(createProduct);
        productsElID.replaceChildren(...products);
        page = json.pagination.page;
        page_info.textContent = "Page " + page + " of " + json.pagination.totalPages;
        previousButton.disabled = !json.pagination.hasPrev;
        nextButton.disabled = !json.pagination.hasNext;
    }
    catch (error)
    {
        productsElID.replaceChildren(make("p", "status error", "Couldn't load products"));
    }
}

async function handleLogin(event)
{
    event.preventDefault();
    loginError.hidden = true;

    try
    {
        const response = await fetch("/auth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ login: loginInput.value, password: passwordInput.value })
        });

        if (!response.ok)
        {
            loginError.textContent = "Wrong login or password";
            loginError.hidden = false;
            return;
        }

        const data = await response.json();
        localStorage.setItem(TOKEN_KEY, data.token);
        passwordInput.value = "";
        showMain(data.token);
    }
    catch
    {
        loginError.textContent = "Server is unavailable";
        loginError.hidden = false;
    }
}

function handleLogout()
{
    showLogin();
}

function init()
{
    const token = localStorage.getItem(TOKEN_KEY);
    if (token)
    {
        showMain(token);
    }
    else
    {
        showLogin();
    }
}

previousButton.addEventListener("click", () => loadPage(page - 1));
nextButton.addEventListener("click", () => loadPage(page + 1));
loginForm.addEventListener("submit", handleLogin);
logoutButton.addEventListener("click", handleLogout);

init();