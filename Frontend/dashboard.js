// ===============================
// READYNEST DASHBOARD JAVASCRIPT
// ===============================

// Dark / Light Mode
const themeBtn = document.querySelector(".theme-btn");

if (themeBtn) {
    themeBtn.addEventListener("click", () => {
        document.body.classList.toggle("light");

        if (document.body.classList.contains("light")) {
            themeBtn.textContent = "☀️";
        } else {
            themeBtn.textContent = "🌙";
        }
    });
}

// ===============================
// Welcome Message
// ===============================

window.addEventListener("load", () => {
    console.log("Welcome to ReadyNest Dashboard");
});

// ===============================
// Card Hover Animation
// ===============================

const cards = document.querySelectorAll(".card");

cards.forEach(card => {

    card.addEventListener("mouseenter", () => {
        card.style.transform = "translateY(-8px)";
    });

    card.addEventListener("mouseleave", () => {
        card.style.transform = "translateY(0)";
    });

});

// ===============================
// Search
// ===============================

const search = document.querySelector(".search input");

if (search) {

    search.addEventListener("keyup", function () {

        const value = this.value.toLowerCase();

        document.querySelectorAll(".card").forEach(card => {

            const text = card.innerText.toLowerCase();

            if (text.includes(value)) {
                card.style.display = "block";
            } else {
                card.style.display = "none";
            }

        });

    });

}

// ===============================
// Notification Bell
// ===============================

const bell = document.querySelector(".notification");

if (bell) {

    bell.addEventListener("click", () => {

        alert(
`Notifications

• HTML Class at 10:00 AM
• Assignment Due Tomorrow
• Attendance Updated`
        );

    });

}

// ===============================
// Logout
// ===============================

const logout = document.querySelector(".logout");

if (logout) {

    logout.addEventListener("click", () => {

        let answer = confirm("Do you want to logout?");

        if (answer) {

            window.location.href = "login.html";

        }

    });

}

// ===============================
// Animated Counters
// ===============================

const numbers = document.querySelectorAll(".card h1");

numbers.forEach(number => {

    const text = number.innerText;

    const value = parseInt(text);

    if (!isNaN(value)) {

        let count = 0;

        let interval = setInterval(() => {

            count++;

            number.innerText = count;

            if (count >= value) {

                number.innerText = text;

                clearInterval(interval);

            }

        }, 30);

    }

});

// ===============================
// Live Date
// ===============================

const today = new Date();

console.log(today.toDateString());

// ===============================
// Sidebar Active Menu
// ===============================

const menuItems = document.querySelectorAll(".sidebar ul li");

menuItems.forEach(item => {

    item.addEventListener("click", () => {

        menuItems.forEach(i => i.classList.remove("active"));

        item.classList.add("active");

    });

});
// Attendance Chart

const ctx = document.getElementById("attendanceChart");

if(ctx){

new Chart(ctx,{

type:"line",

data:{

labels:[
"Mon",
"Tue",
"Wed",
"Thu",
"Fri",
"Sat",
"Sun"
],

datasets:[{

label:"Attendance %",

data:[
90,
95,
100,
96,
92,
98,
100
],

borderColor:"#ff7b00",

backgroundColor:"rgba(255,123,0,.2)",

fill:true,

tension:.4,

pointRadius:5

}]

},

options:{

responsive:true,

plugins:{

legend:{
display:true
}

}

}

});

}
(function () {
    const pages = {
        "Class Schedule": "No classes scheduled yet.",
        "Attendance": "No attendance records yet.",
        "Resources": "No resources added yet.",
        "Assignments": "No assignments yet.",
        "Notifications": "No new notifications.",
        "Profile": "Your profile details will appear here.",
        "Settings": "Settings will appear here."
    };

    const main = document.querySelector("main");
    const panel = document.createElement("section");
    panel.style.cssText = "padding:30px;color:white";
    panel.hidden = true;
    main.appendChild(panel);

    document.querySelectorAll("li, a, button").forEach(function (item) {
        const name = item.textContent.trim();
        if (main.contains(item)) return;
        if (!pages[name] && name !== "Dashboard" && name !== "Logout") return;

        item.style.cursor = "pointer";
        item.addEventListener("click", function (e) {
            e.preventDefault();
            if (name === "Logout") {
                window.location.href = "login.html";
                return;
            }
            const home = name === "Dashboard";
            Array.from(main.children).forEach(function (child) {
                child.style.display = home ? "" : "none";
            });
            panel.hidden = home;
            panel.style.display = home ? "none" : "block";
            if (!home) {
                panel.innerHTML = "<h1>" + name + "</h1><p>" + pages[name] + "</p>";
            }
        });
    });
})();
(function () {
    fetch("/api/me").then(function (res) {
        if (!res.ok) throw new Error("Not logged in");
        return res.json();
    }).then(function (me) {
        const attendance = me.totalClasses
            ? Math.round(me.attendedClasses * 100 / me.totalClasses) : 0;
        const values = {
            "Attendance": attendance + "%",
            "Internship XP": me.xp + " XP",
            "Completed Sessions": me.completedSessions,
            "Upcoming Classes": me.upcomingClasses
        };
        document.querySelectorAll("main .cards > div").forEach(function (card) {
            const title = card.firstElementChild.textContent.trim();
            if (title in values) card.lastElementChild.textContent = values[title];
        });
        document.querySelectorAll("body *").forEach(function (el) {
            if (el.children.length) return;
            const text = el.textContent.trim();
            if (text === "Tanu") el.textContent = me.name;
            if (text === "Student") el.textContent = me.role;
        });
    }).catch(function () {
        window.location.replace("login.html");
    });

    document.addEventListener("click", function (e) {
        const item = e.target.closest("li, a, button");
        if (!item || item.textContent.trim() !== "Logout") return;
        e.preventDefault();
        e.stopPropagation();
        fetch("/logout", { method: "POST" }).finally(function () {
            window.location.replace("login.html");
        });
    }, true);
})();
(function () {
    fetch("/api/me").then(function (res) {
        return res.ok ? res.json() : null;
    }).then(function (me) {
        if (!me) return;
        const percent = me.totalClasses
            ? Math.round(me.attendedClasses * 100 / me.totalClasses) : 0;
        const values = {
            "Attendance": percent + "%",
            "Internship XP": me.xp + " XP",
            "Completed Sessions": me.completedSessions,
            "Upcoming Classes": me.upcomingClasses
        };
        function apply() {
            document.querySelectorAll("main *").forEach(function (title) {
                const name = title.textContent.trim();
                const old = title.nextElementSibling;
                if (title.children.length || !(name in values) || !old) return;
                const fresh = old.cloneNode(false);
                fresh.removeAttribute("data-target");
                fresh.textContent = values[name];
                old.replaceWith(fresh);
            });
        }
        apply();
        setTimeout(apply, 3000);
    });
})();