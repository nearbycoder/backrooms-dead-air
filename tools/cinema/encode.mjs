import {execFileSync} from 'node:child_process'
import {fps} from './edit.mjs'
execFileSync('ffmpeg',[
  '-y','-v','error','-framerate',String(fps),'-i','.work/cinema/frames/%04d.jpg',
  '-f','f32le','-ar','48000','-ac','2','-i','.work/cinema/mix.f32',
  '-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
  '-c:v','libx264','-threads','6','-preset','slow','-crf','19','-maxrate','5600k','-bufsize','11200k',
  '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:a','aac','-b:a','160k',
  '-movflags','+faststart','-shortest','public/media/trailer.mp4'
],{stdio:'inherit'})
// Lower video bitrate on compact screens and connections in data saver mode.
execFileSync('ffmpeg',[
  '-y','-v','error','-i','public/media/trailer.mp4','-vf','scale=960:540:flags=lanczos',
  '-c:v','libx264','-threads','4','-preset','slow','-crf','22','-maxrate','1600k','-bufsize','2400k',
  '-c:a','aac','-b:a','96k','-movflags','+faststart','public/media/trailer-small.mp4'
],{stdio:'inherit'})
