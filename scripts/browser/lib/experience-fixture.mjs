import { chromium, webkit, firefox } from 'playwright';
// Existing learning-flow tests represent a student who already chose experience.
// Account-entry tests run independently without this precondition.
for (const type of [chromium, webkit, firefox]) {
 const launch = type.launch.bind(type);
 type.launch = async (...args) => {
  const browser = await launch(...args), newContext = browser.newContext.bind(browser);
  browser.newContext = async (...options) => {
   const context = await newContext(...options);
   if (process.env.LEARNING_TEST_EXPERIENCE !== 'off') await context.addInitScript(() => {
    sessionStorage.setItem('english-entry-experience-v1','yes');
    // Legacy learning tests explicitly start in free-selection mode. A separate
    // default-interface test verifies that real visits keep this folded.
    const open = () => { const panel=document.querySelector('details.home-explore');if(panel&&!panel.open)panel.open=true; };
    new MutationObserver(open).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
    document.addEventListener('DOMContentLoaded',open);
   });
   return context;
  };
  return browser;
 };
}
