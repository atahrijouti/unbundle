const root = document.documentElement
const button = document.createElement("button")
button.textContent = root.dataset.themeName ?? ""
button.addEventListener("click", () => {
  let nextTheme = "night"
  if (root.dataset.theme === "night") {
    nextTheme = "day"
  }
  localStorage.setItem("theme", nextTheme)
  location.reload()
})
document.querySelector("nav")?.append(button)
