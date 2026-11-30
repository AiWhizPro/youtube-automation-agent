const { execFile } = require('child_process');
const fs = require('fs');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

let cachedPath = null;

/**
 * Resolve the FFmpeg binary to use, in order of preference:
 * 1. FFMPEG_PATH environment variable
 * 2. Bundled binary from the optional ffmpeg-static package
 * 3. `ffmpeg` on the system PATH
 */
function getFFmpegPath() {
  if (cachedPath) {
    return cachedPath;
  }

  if (process.env.FFMPEG_PATH) {
    cachedPath = process.env.FFMPEG_PATH;
    return cachedPath;
  }

  try {
    cachedPath = require('ffmpeg-static');
  } catch (error) {
    cachedPath = null;
  }

  cachedPath = cachedPath || 'ffmpeg';
  return cachedPath;
}

async function checkFFmpeg() {
  try {
    await execFileAsync(getFFmpegPath(), ['-version']);
    return true;
  } catch (error) {
    return false;
  }
}

async function runFFmpeg(args) {
  return execFileAsync(getFFmpegPath(), args, { maxBuffer: 32 * 1024 * 1024 });
}

function getFFprobePath() {
  if (process.env.FFPROBE_PATH) return process.env.FFPROBE_PATH;
  const ffmpegPath = getFFmpegPath();
  if (ffmpegPath !== 'ffmpeg') {
    const candidate = ffmpegPath.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1');
    if (candidate !== ffmpegPath && fs.existsSync(candidate)) return candidate;
  }
  return 'ffprobe';
}

async function getMediaDuration(filePath) {
  try {
    const { stdout } = await execFileAsync(getFFprobePath(), [
      '-v', 'error', '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1', filePath
    ]);
    const duration = Number(String(stdout || '').trim());
    if (Number.isFinite(duration) && duration > 0) return duration;
  } catch (_error) {
    // The bundled ffmpeg-static package does not include ffprobe; use FFmpeg's metadata output below.
  }

  try {
    await runFFmpeg(['-i', filePath]);
  } catch (error) {
    const match = String(error.stderr || '').match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/i);
    if (match) {
      const duration = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
      if (Number.isFinite(duration) && duration > 0) return duration;
    }
  }
  throw new Error(`Could not determine media duration for ${filePath}`);
}



async function probeMedia(filePath) {
  try {
    const { stdout } = await execFileAsync(getFFprobePath(), [
      '-v', 'error',
      '-show_entries',
      'format=duration:stream=codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate',
      '-of', 'json',
      filePath
    ], { maxBuffer: 8 * 1024 * 1024 });

    const result = JSON.parse(stdout);
    const streams = Array.isArray(result.streams) ? result.streams : [];
    const video = streams.find(stream => stream.codec_type === 'video');
    const audio = streams.find(stream => stream.codec_type === 'audio');
    const duration = Number(result.format?.duration);

    if (!video || !Number.isFinite(duration) || duration <= 0) {
      throw new Error('MP4 has no valid video stream or duration');
    }

    return {
      duration,
      hasVideo: true,
      hasAudio: Boolean(audio),
      videoCodec: video.codec_name || null,
      audioCodec: audio?.codec_name || null,
      width: Number(video.width) || null,
      height: Number(video.height) || null,
      frameRate: video.avg_frame_rate || video.r_frame_rate || null
    };
  } catch (probeError) {
    try {
      await runFFmpeg(['-i', filePath]);
    } catch (error) {
      const output = String(error.stderr || error.stdout || '');
      const durationMatch = output.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/i);
      const videoMatch = output.match(/Stream #\d+:\d+[^:\r\n]*:\s*Video:\s*([^,\r\n]+)/i);
      const audioMatch = output.match(/Stream #\d+:\d+[^:\r\n]*:\s*Audio:\s*([^,\r\n]+)/i);
      const resolutionMatch = output.match(/,\s*(\d{2,5})x(\d{2,5})(?:[,\s])/);
      const frameRateMatch = output.match(/,\s*(\d+(?:\.\d+)?)\s*fps/i);

      if (durationMatch && videoMatch) {
        const duration =
          Number(durationMatch[1]) * 3600 +
          Number(durationMatch[2]) * 60 +
          Number(durationMatch[3]);

        if (Number.isFinite(duration) && duration > 0) {
          return {
            duration,
            hasVideo: true,
            hasAudio: Boolean(audioMatch),
            videoCodec: videoMatch[1].trim(),
            audioCodec: audioMatch?.[1]?.trim() || null,
            width: resolutionMatch ? Number(resolutionMatch[1]) : null,
            height: resolutionMatch ? Number(resolutionMatch[2]) : null,
            frameRate: frameRateMatch ? `${frameRateMatch[1]} fps` : null
          };
        }
      }

      throw new Error(
        `Media verification failed: FFmpeg could not verify "${filePath}". ` +
        `FFprobe error: ${probeError.message}. FFmpeg error: ${error.message}`
      );
    }

    throw new Error(`Media verification failed: unable to inspect "${filePath}"`);
  }
}



function ffmpegInstallHint() {
  const hints = {
    win32: 'winget install Gyan.FFmpeg (then restart your terminal)',
    darwin: 'brew install ffmpeg',
    linux: 'sudo apt install ffmpeg (or your distro equivalent)'
  };

  const platformHint = hints[process.platform] || 'https://ffmpeg.org/download.html';
  return `FFmpeg not found. Install it with: ${platformHint} — or run "npm install" again to fetch the bundled ffmpeg-static binary, or set FFMPEG_PATH to your ffmpeg executable.`;
}

module.exports = {
  getFFmpegPath,
  getFFprobePath,
  getMediaDuration,
  probeMedia,
  checkFFmpeg,
  runFFmpeg,
  ffmpegInstallHint
};
