const express = require("express");
const session = require("express-session");
const bodyParser = require("body-parser");
const path = require("path");
const cors = require('cors');
const port = process.env.PORT || process.env.port || 3001;
const sessionSecret = process.env.SESSION_SECRET;

if (!sessionSecret) throw new Error('Missing environment variable SESSION_SECRET');

const gameRouter = require('./routes/gameRouter');

var app = express();

app.use(cors());
app.use(express.static('assets'));
app.options('*', cors());

app.use(
	session({
		key: 'textsimengine',
		secret: sessionSecret,
		resave: true,
		saveUninitialized: true,
		cookie: { maxAge: 60000 }
	}
));

app.use(bodyParser.urlencoded({extended : true}));
app.use(bodyParser.json());

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use(express.static(path.join(__dirname, 'public')));
app.use(function(req, res, next) {
	res.setHeader('Access-Control-Allow-Origin', '*');
	res.setHeader('Access-Control-Allow-Credentials', 'true');
	res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,OPTIONS,POST,PUT,DELETE');
	res.setHeader('Access-Control-Allow-Headers', 'Access-Control-Allow-Headers, Origin,Accept, X-Requested-With, Content-Type, Access-Control-Request-Method, Access-Control-Request-Headers');
	res.setHeader('Cache-Control', 'no-cache');
	next();
});

app.get('/', function(request, response) {
	response.sendFile(path.join(__dirname + '/views/create_game.html'));
});

app.use('/game', gameRouter);
app.use('/exports', express.static('exportedGames'));

app.get('/home', function(request, response) {
	if (request.session.loggedin) {
		response.send('Welcome back, ' + request.session.username + '!');
	} else {
		response.send('Please login to view this page!');
	}
	response.end();
});

app.listen(port);
// console.log("Listening to port " + port);
