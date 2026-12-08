chrome.runtime.onMessage.addListener((m,sender,reply)=>{if(m?.type==='samad-open-options'){chrome.runtime.openOptionsPage().then(()=>reply(true)).catch(()=>reply(false));return true;}});

chrome.runtime.onInstalled.addListener(({reason})=>{if(reason==='install')chrome.tabs.create({url:chrome.runtime.getURL('welcome.html')}).catch(()=>{});});
