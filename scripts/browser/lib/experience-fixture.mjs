import { chromium, webkit, firefox } from 'playwright';
// Legacy domain-flow checks deliberately start with the comprehensive route and
// navigation/course tools expanded. Raw interface tests verify the quiet default.
for (const type of [chromium, webkit, firefox]) {
 const launch=type.launch.bind(type);
 type.launch=async(...args)=>{const browser=await launch(...args),newContext=browser.newContext.bind(browser);
  browser.newContext=async(...options)=>{const context=await newContext(...options);
   if(process.env.LEARNING_TEST_EXPERIENCE!=='off')await context.addInitScript(({legacy,expandExplore})=>{
    sessionStorage.setItem('english-entry-experience-v1','yes');
    if(!legacy)return;
    if(localStorage.getItem('english-learning-route-v1:guest')===null)localStorage.setItem('english-learning-route-v1:guest',JSON.stringify({version:1,focus:'balanced',lessonId:null}));
    if(!expandExplore)return;
    let selected=false;
    const open=()=>{const tools=document.querySelector('details.learning-tools');if(tools&&!tools.hidden){if(!tools.open)tools.open=true;if(!selected){const button=[...tools.querySelectorAll('button')].find(b=>b.textContent==='自选短文和词卡'||b.textContent==='自己选词卡或短文');if(button){selected=true;button.click();}}}const panel=document.querySelector('details.home-explore');if(panel&&!panel.hidden&&!panel.open)panel.open=true;};
    new MutationObserver(open).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden']});document.addEventListener('DOMContentLoaded',open);
   },{legacy:process.env.LEARNING_TEST_COURSE_DEFAULT!=='1',expandExplore:process.env.LEARNING_TEST_KEEP_CLOSED!=='1'});
   return context;
  };return browser;
 };
}
