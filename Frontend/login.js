// ===============================
// ReadyNest Login JavaScript
// ===============================

const form = document.querySelector("form");

const email = document.querySelector('input[type="email"]');
const password = document.querySelector('input[type="password"]');

const loginBox = document.querySelector(".login-box");

window.onload = () => {
    loginBox.style.opacity = "0";
    loginBox.style.transform = "translateY(40px)";

    setTimeout(() => {
        loginBox.style.transition = "0.8s";
        loginBox.style.opacity = "1";
        loginBox.style.transform = "translateY(0)";
    }, 200);
};

form.addEventListener("submit", function (e) {

    e.preventDefault();

    if (email.value.trim() === "") {
        alert("Enter your email.");
        email.focus();
        return;
    }

    if (password.value.trim() === "") {
        alert("Enter your password.");
        password.focus();
        return;
    }

    // Demo Login
    if (
        email.value === "admin@readynest.com" &&
        password.value === "123456"
    ) {

        localStorage.setItem("username", "Admin");

        alert("Login Successful!");

        window.location.href = "dashboard.html";

    } else {

        alert("Invalid Email or Password");

    }

});