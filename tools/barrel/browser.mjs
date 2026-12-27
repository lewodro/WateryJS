import {existsSync} from 'node:fs'
import {chromium} from 'playwright'

export function launch(software){
  const args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist']
  if(software)args.push('--enable-features=Vulkan','--use-angle=swiftshader','--use-vulkan=swiftshader',
    '--disable-vulkan-surface','--use-webgpu-adapter=swiftshader')
  else if(process.platform==='linux')args.push('--enable-features=Vulkan','--use-angle=vulkan','--disable-vulkan-surface')
  const executablePath=process.env.CHROMIUM||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  return chromium.launch({executablePath,args})
}
