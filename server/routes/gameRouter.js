var express = require('express');
var router = express.Router();

var gameController = require('../controllers/gameController');

// router.post('/auth', gameController.authenticate);
// router.post('/logout', gameController.logout);
router.post('/login', gameController.login);
router.post('/createGame', gameController.createGame);
router.get('/:alias', gameController.loadGame);
router.post('/save/:alias', gameController.saveGame);
router.post('/export/:alias', gameController.exportGame);
router.get('/download/:alias', gameController.downloadGame);
router.post('/checkAlias', gameController.checkAlias);

module.exports = router;