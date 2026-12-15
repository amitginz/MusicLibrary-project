// Runs before every test file, before the app (and its env validation) is imported.
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI ??= 'mongodb://unused-in-tests';
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';
process.env.YOUTUBE_API_KEY = 'test-youtube-key';
process.env.CLOUDINARY_CLOUD_NAME = '';
