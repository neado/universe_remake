import sp from '@sparticuz/chromium';
import { chromium } from 'playwright-core';
export async function launch() {
  const executablePath = await sp.executablePath();
  const args = sp.args.filter(x=>!['--single-process','--disable-web-security','--hide-scrollbars'].includes(x));
  return chromium.launch({headless:true,executablePath,args:[...args,'--enable-unsafe-swiftshader']});
}
