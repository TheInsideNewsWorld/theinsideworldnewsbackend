// const express = require('express');
// const createResource = require('./core/createResource');
// const authRoutes = require('./auth/auth.routes');
// const customRoutes = require('./custom/custom.routes');
// const userController = require('./modules/user/user.controller');

// const M = require('./models/_model_exports');

// const router = express.Router();

// const resource = (model, entityName, searchableFields = [], extra = {}) =>
//   createResource({ model, entityName, options: { searchableFields }, ...extra }).router;

// // ---- Custom user resource (apna controller + custom route) ----
// const { router: userRoutes } = createResource({
//   model: M.User,
//   entityName: 'User',
//   controller: userController,
//   options: { searchableFields: ['name', 'email', 'mobile'] },
//   auth: { create: false }, // register public
//   customRoutes: (r, ctrl, { buildMiddlewares }) => {
//     r.get('/search-by-email', ...buildMiddlewares('getById'), ctrl.findByEmail);
//   },
// });

// const moduleRoutes = [
//   { path: '/auth', route: authRoutes },
//   { path: '/custom-api', route: customRoutes },
//   { path: '/users', route: userRoutes },

//   { path: '/sessions', route: resource(M.Sessions, 'Sessions', []) },
//   // { path: '/flags', route: resource(M.Flag, 'Flag', ['flagKey', 'flagDescription']) }, 
//   { path: '/activity-logs', route: resource(M.ActivityLog, 'ActivityLogs', []) },

// ];

// moduleRoutes.forEach(({ path, route }) => router.use(path, route));

// module.exports = router;





const express = require('express');
const createResource = require('./core/createResource');
const authRoutes = require('./auth/auth.routes');
const customRoutes = require('./custom/custom.routes');
const userController = require('./modules/user/user.controller');

const M = require('./models/_model_exports');

const router = express.Router();

const resource = (model, entityName, searchableFields = [], extra = {}) =>
  createResource({ model, entityName, options: { searchableFields }, ...extra }).router;

// ---- Custom user resource (apna controller + custom route) ----
const { router: userRoutes } = createResource({
  model: M.User,
  entityName: 'User',
  controller: userController,
  options: { searchableFields: ['name', 'email', 'mobile'] },
  auth: { create: false }, // register public
  customRoutes: (r, ctrl, { buildMiddlewares }) => {
    r.get('/search-by-email', ...buildMiddlewares('getById'), ctrl.findByEmail);
  },
});

// [path, model, entityName, searchableFields]
// searchableFields: match these with the real field names in each schema
const resources = [
  // ---------- base ----------
  ['/sessions', M.Sessions, 'Sessions', []],
  ['/activity-logs', M.ActivityLog, 'ActivityLogs', []],
  // PasswordReset is deliberately not exposed (holds OTP / reset token hashes)

  // ---------- system ----------
  ['/languages', M.Language, 'Language', ['name', 'code']],
  ['/app-versions', M.AppVersion, 'AppVersion', ['version']],
  ['/static-pages', M.StaticPage, 'StaticPage', ['title', 'slug']],
  ['/faqs', M.Faq, 'Faq', ['question', 'answer']],
  ['/support-tickets', M.SupportTicket, 'SupportTicket', ['subject']],

  // ---------- location ----------
  ['/countries', M.Country, 'Country', ['name']],
  ['/states', M.State, 'State', ['name']],
  ['/districts', M.District, 'District', ['name']],
  ['/talukas', M.Taluka, 'Taluka', ['name']],
  ['/villages', M.Village, 'Village', ['name']],

  // ---------- content ----------
  ['/categories', M.Category, 'Category', ['name', 'slug']],
  ['/sub-categories', M.SubCategory, 'SubCategory', ['name', 'slug']],
  ['/tags', M.Tag, 'Tag', ['name', 'slug']],
  ['/authors', M.Author, 'Author', ['name']],
  ['/news', M.News, 'News', ['title', 'slug']],
  ['/reels', M.Reel, 'Reel', ['title']],
  ['/comments', M.Comment, 'Comment', []],
  ['/likes', M.Like, 'Like', []],
  ['/bookmarks', M.Bookmark, 'Bookmark', []],
  ['/epapers', M.EPaper, 'EPaper', ['title']],

  // ---------- notification ----------
  ['/push-notifications', M.PushNotification, 'PushNotification', ['title']],
  ['/user-notifications', M.UserNotification, 'UserNotification', []],

  // ---------- monetization ----------
  ['/subscription-plans', M.SubscriptionPlan, 'SubscriptionPlan', ['name']],
  ['/user-subscriptions', M.UserSubscription, 'UserSubscription', []],
  ['/payments', M.Payment, 'Payment', []],
  ['/advertisements', M.Advertisement, 'Advertisement', ['title']],
];

router.use('/auth', authRoutes);
router.use('/custom-api', customRoutes);
router.use('/users', userRoutes);

resources.forEach(([path, model, entityName, fields]) =>
  router.use(path, resource(model, entityName, fields))
);

module.exports = router;