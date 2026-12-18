const form = document.getElementById("loginForm");
const message = document.getElementById("message");

form.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    try {
        const response = await fetch("/api/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify({ email, password })
        });

        const result = await response.json();

        if (response.ok) {
            message.textContent = "Login successful!";
            message.style.color = "green";

            form.reset();

            setTimeout(function () {
                window.location.href = "index.html";
            }, 1000);

        } else {
            message.textContent = result.message || "Login failed!";
            message.style.color = "red";
        }

    } catch (error) {
        console.error("Login Error:", error);
        message.textContent = "Something went wrong. Please try again.";
        message.style.color = "red";
    }
});