var Game = require('../models/gameModel.js');
var fs = require('fs');
var archiver = require('archiver');

exports.authenticate = function(req, res) {
	var username = req.body.username;
	var password = req.body.password;
	if (username && password) { // input were found
		User.login(username, password, function(err, result) {
			if(err)
				res.send(err);
			else if(result.length) {
				req.session.loggedin = true;
				req.session.username = username;
				res.redirect('/home');
			}
		});
	} else { // missing input
		res.send('Please enter Username and Password!');
		res.end();
	}
}

exports.logout = function(req, res) {
	req.session.loggedin = false;
	req.session.destroy();
	req.session = null;
}

exports.login = function(req, res) {
	var alias = req.body.username;
	var password = req.body.password;
	if (alias && password) {
		Game.login(alias, password, function(err, result) {
			if(err)
				res.send({
					token: err
				});
			else if(result.length) {
				var tokenStr = result[0].alias + result[0].password;
				// console.log(tokenStr);
				res.send({
					tokenStr: tokenStr,
					token: String(result[0].password_crypt)
				});
			}
		});
	}
}

exports.createGame = function(req, res) {
	// console.log(req.body);
	var newGame = new Game(req.body);
	Game.createGame(newGame, function(err, result) {
		if(err)
			res.send(err);
		else
			// res.sendStatus(200);
			// res.redirect('/game/' + req.body.alias);
			res.send(result)
	});
}

exports.loadGame = function(req, res) {
	var alias = req.params.alias;
	Game.loadGame(alias, function(err, result) {
		if(err)
			res.send(err);
		else{
			// console.log(result);
			res.send(result);
		}
	});
}

exports.saveGame = function(req, res) {
	var gameData = new Game(req.body);
	Game.saveGame(gameData, function(err, data) {
		if(err)
			res.send(err);
		else
			res.sendStatus(200);
	});
}

exports.exportGame = function(req, res) {
	var gameData = new Game(req.body);
	Game.exportGame(gameData, function(err, data) {
		if(err)
			res.send(err);
		else
			res.sendStatus(200);
	})
}

exports.downloadGame = function(req, res) {
	const archive = archiver.create('zip', {});
	const file = "./exportedGames/" + req.params.alias + ".zip";
	const output = fs.createWriteStream('./' + file)

	archive.pipe(output);
	archive
		.directory('./' + req.params.alias)
		.finalize();

	output.on('finish', () => { res.download(file); });
	// setTimeout(function() {
	// 	try{
	// 		fs.unlinkSync(file); // file deletion
	// 	}
	// 	catch (err){
	// 		console.error(err);
	// 	}
	// })
}

exports.checkAlias = function(req, res) {
	Game.checkAlias(req.body.alias, function(err, result) {
		if(err)
			res.send(err);
		else
			res.send(result);
	})
}