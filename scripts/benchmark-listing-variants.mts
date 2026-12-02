import sharp from "sharp";
import { performance } from "node:perf_hooks";
import { buildListingPhotoVariants } from "../src/lib/listing-photo-variants";

const width = 3000;
const height = 2000;
const pixels = Buffer.alloc(width * height * 3);
let seed = 42;
for (let y=0;y<height;y++) for(let x=0;x<width;x++) {
  seed = (Math.imul(seed,1664525)+1013904223)>>>0;
  const i = 3*(y*width+x);
  const noise = seed >>> 27;
  pixels[i] = (x%256 + noise) % 256;
  pixels[i+1] = (y%256 + noise) % 256;
  pixels[i+2] = ((x+y)%256 + noise) % 256;
}
const jpeg = await sharp(pixels,{raw:{width,height,channels:3}}).jpeg({quality:88}).toBuffer();
for (const format of ["webp","avif"] as const) {
  await buildListingPhotoVariants(jpeg,format);
  const start = performance.now();
  const before = process.cpuUsage();
  const count = 3;
  let bytes = 0;
  for(let index=0;index<count;index++) {
    bytes = (await buildListingPhotoVariants(jpeg,format)).reduce((sum,asset)=>sum+asset.data.length,0);
  }
  const cpu = process.cpuUsage(before);
  console.log(JSON.stringify({format, inputBytes: jpeg.length, outputBytes: bytes,
    wallMs: Math.round((performance.now()-start)/count), cpuMs: Math.round((cpu.user+cpu.system)/1000/count)}));
}
