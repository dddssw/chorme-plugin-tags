// 监听闹钟触发
chrome.alarms.onAlarm.addListener((alarm) => {
  chrome.storage.local.get(alarm.name, (result) => {
    const data = result[alarm.name];
    showNotification(data.title);
    chrome.storage.local.remove(alarm.name, () => {
      console.log("定时器数据已删除");
    });
  });
});

// 封装通知函数
function showNotification(title) {
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icons/man.png", // manifest.json 中声明的图标
      title: "时间到了",
      message: title,
      requireInteraction:true,
    });
}
