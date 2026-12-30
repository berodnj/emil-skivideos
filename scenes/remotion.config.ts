import {Config} from '@remotion/cli/config';

// GitHub-Runner haben keine GPU: laut remotion.dev/docs/gl-options ist dort "swangle" empfohlen, "angle" schlaegt fehl.
Config.setChromiumOpenGlRenderer('swangle');
Config.setVideoImageFormat('jpeg');
Config.setCodec('h264');
Config.setPixelFormat('yuv420p');
