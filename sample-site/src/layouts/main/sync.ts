const themes: Record<string, string> = { day: "thème · beige", night: "thème · café" }
let theme = "day"
if (localStorage.getItem("theme") === "night") {
  theme = "night"
}
document.documentElement.dataset.theme = theme
document.documentElement.dataset.themeName = themes[theme]
