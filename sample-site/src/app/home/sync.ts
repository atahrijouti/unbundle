const hour = new Date().getHours()
let daytime = "night"
if (hour >= 6 && hour < 18) {
  daytime = "day"
}
document.documentElement.dataset.daytime = daytime
