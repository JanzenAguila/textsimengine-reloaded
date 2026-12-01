var sql = require('./dbconf.js');
var fs = require('fs');
var bcrypt = require('bcrypt');

var Game = function(game) {
	this.id = game.id;
	this.name = game.name;
	this.alias = game.alias;
	this.password = game.password;
	this.pages = game.pages;
}

Game.checkAlias = function checkAlias(alias, res) {
	// console.log(alias);
	sql.query('SELECT alias FROM games WHERE alias = ?', [alias], function(err, result) {
		if(result.length > 0) {
			res(null, "Reject");
		}
		else {
			res(null, "Accept");
		}
	})
}

Game.login = function login(alias, password, res) {
	const invalidCredentials = 'Incorrect Game name and/or Password!';
	sql.query('SELECT id, name, alias, password_crypt FROM games WHERE alias = ?', [alias], function(err, result) {
		if (result.length === 0) return res(invalidCredentials);

		bcrypt.compare(password, String(result[0].password_crypt), function(err, matches) {
			if (err) return res(err, null);
			if (!matches) return res(invalidCredentials);
			res(null, result);
		});
	});
}

Game.createGame = function createGame(game, res) {
	var name = game.name;
	var alias = game.alias;
	var password = game.password;
	var encryptedPW = bcrypt.hash(password, 10, function(err, hash) {
		sql.query('SELECT alias FROM games WHERE alias = ?', [alias], function(err, result) {
			if (result.length > 0) {
				res('Alias has been used.');
			} else {
				sql.query("INSERT into games (`name`, `alias`, `password`, `password_crypt`) values (?,?,?,?)", [name, alias, password, hash], function(err, result) {
					if(err)
						res(err, null);
					else {
						sql.query("SELECT id FROM games WHERE alias = ?", [alias], function(err, result1) {
							if(err)
								res(err, null);
							else{
								sql.query("INSERT INTO game_pages (`game_id`, `page_num`, `prev_page`, `decision`, `title`, `content`, `depth`, `skipto`) values (?, '1', '0', 'N', 'First item', 'Edit this content', '0', '-1')", [result1[0].id], function(err, result2) {
									if(err)
										res(err, null);
									else
										res(null, result2);
								})
							}
						});
					}
				});
			}
		});
	})
}

Game.loadGame = function loadGame(alias, res) {
	sql.query('SELECT id, alias, name FROM games WHERE alias = ?', [alias], function(err, result) {
		if (result.length > 0) {
			var game = result[0];
			var id = game.id;
			var data = {}
			sql.query('SELECT page_num, prev_page, decision, content, depth, skipto, title, nodeSound FROM game_pages WHERE game_id = ?', [id], function(err, result2) {
				if(err)
					res(err, null);
				else {
					data = [result2, game];
				}
			});
			sql.query('SELECT game_id, page_num_id, variable_content FROM variables WHERE game_id = ?', [id], function(err, result3) {
				if(err)
					res(err, null);
				else {
					data.push(result3);
				}
			});
			sql.query('SELECT game_id, page_num_id, condition_content FROM conditions WHERE game_id = ?', [id], function(err, result4) {
				if(err)
					res(err, null);
				else {
					data.push(result4);
					// console.log(data);
					res(null, data);
				}
			});
		} else {
			res(err, null);
		}
	});
}

Game.saveGame = function saveGame(data, result) {
	// console.log(data);
	var query = ""
	var ext = "";
	query = "DELETE FROM game_pages WHERE game_id = " + data.pages[0].game_id;
	sql.query(query, function(err, res) {
		if(err){
			result(err, null);
		}
		// else {
		// 	// console.log("SUCCESSFULLY WIPED OLD PAGE DATA");
		// }
	})
	query = "DELETE FROM variables WHERE game_id = " + data.pages[0].game_id;
	sql.query(query, function(err, res) {
		if(err){
			result(err, null);
		}
		// else {
		// 	// console.log("SUCCESSFULLY WIPED OLD VARIABLE DATA");
		// }
	})
	query = "DELETE FROM conditions WHERE game_id = " + data.pages[0].game_id;
	sql.query(query, function(err, res) {
		if(err){
			result(err, null);
		}
		// else {
		// 	// console.log("SUCCESSFULLY WIPED OLD CONDITION DATA");
		// }
	})
	query = "UPDATE games SET name = '" + data.name + "' where id = " + data.id;
	sql.query(query, function(err, res) {
		if(err){
			result(err, null);
		}
		// else {
		// 	// console.log("UPDATED NAME");
		// }
	})

	for(var i in data.pages) {
		if (data.pages[i].decision == "" && data.pages[i].skipto == "")
			ext += "('" + data.id + "', '" + data.pages[i].title + "', '"  + data.pages[i].content + "', '" + 'NULL' + "', '" + data.pages[i].page_num + "', '" + data.pages[i].prev_page + "', '" + data.pages[i].depth + "', '" + -1 + "', '" + data.pages[i].nodeSound + "'),";
		else if(data.pages[i].decision == "" && data.pages[i].skipto != "")
			ext += "('" + data.id + "', '" + data.pages[i].title + "', '"  + data.pages[i].content + "', '" + 'NULL' + "', '" + data.pages[i].page_num + "', '" + data.pages[i].prev_page + "', '" + data.pages[i].depth + "', '" + data.pages[i].skipto + "', '" + data.pages[i].nodeSound + "'),";
		else if(data.pages[i].decision != "" && data.pages[i].skipto == "")
			ext += "('" + data.id + "', '" + data.pages[i].title + "', '"  + data.pages[i].content + "', '" + data.pages[i].decision + "', '" + data.pages[i].page_num + "', '" + data.pages[i].prev_page + "', '" + data.pages[i].depth + "', '" + -1 + "', '" + data.pages[i].nodeSound + "'),";
		else
			ext += "('" + data.id + "', '" + data.pages[i].title + "', '"  + data.pages[i].content + "', '" + data.pages[i].decision + "', '" + data.pages[i].page_num + "', '" + data.pages[i].prev_page + "', '" + data.pages[i].depth + "', '" + data.pages[i].skipto + "', '" + data.pages[i].nodeSound + "'),";
	}
	ext = ext.slice(0, -1) // removes last character, which is comma
	query = "INSERT INTO game_pages (game_id, title, content, decision, page_num, prev_page, depth, skipto, nodeSound) VALUES " + ext;
	sql.query(query, function(err, res) {
		if(err){
			result(err, null);
		}
		// else {
		// 	// console.log("SUCCESSFULLY SAVED GAME PAGES");
		// }
	});

	// VARIALBES
	ext = "";
	let varCheck = 0;
	for(var i in data.pages) {
		if(data.pages[i].variables.length > 0){
			varCheck = 1;
			for(let j in data.pages[i].variables)
				ext += "('" + data.id + "', '" + data.pages[i].page_num + "', '" + data.pages[i].variables[j] + "'),";
		}
	}
	if(varCheck == 1) {
		ext = ext.slice(0, -1) // removes last character, which is comma
		query = "INSERT INTO variables (game_id, page_num_id, variable_content) VALUES " + ext;
		sql.query(query, function(err, res) {
			if(err){
				result(err, null)
			}
			// else {
			// 	// console.log("SUCCESSFULLY SAVED VARIABLES");
			// }
		})
	}

	// CONDITIONS
	ext = "";
	varCheck = 0;
	for(var i in data.pages) {
		if(data.pages[i].variableConditions.length > 0) {
			varCheck = 1;
			for(let j in data.pages[i].variableConditions) {
				ext += "('" + data.id + "', '" + data.pages[i].page_num + "', '" + data.pages[i].variableConditions[j] + "'),";
			}
		}
	}
	if(varCheck == 1) {
		ext = ext.slice(0, -1) // removes last character, which is comma
		query = "INSERT INTO conditions (game_id, page_num_id, condition_content) VALUES " + ext;
		sql.query(query, function(err, res) {
			if(err){
				result(err, null)
			}
			else {
				// console.log("SUCCESSFULLY SAVED CONDITIONS");
				result(null, res);
			}
		})
	}
	else {
		result(null, "OK");
	}
}

Game.exportGame = function exportGame(data, result) {
	var dir = './exportedGames/' + data.alias;
	if(!fs.existsSync(dir)) {
		fs.mkdirSync(dir);
	}

	// create a page template for the index page
	const homepage = "<!DOCTYPE html><html><head><title>" + data.alias + "</title><style type=\"text/css\">body, html{margin: 0; padding: 0; height: 100%;}</style></head><body><iframe style=\"position: relative; top: 0; left: 0; width: 100%; height: 100%; border: 0; text-align: center\" src=\"pages/1.html\"></iframe></body></html>";

	try {
		fs.writeFile(dir + "/index.html", homepage, err => {
			if(err)
				console.error(err);
			// else
				// console.log("SUCC INDEX");
		});
	}
	catch(err) {
		console.error(err);
	}

	// succeeding pages
	dir += "/pages";
	if(!fs.existsSync(dir)) {
		fs.mkdirSync(dir);
	}

	const css = "body {text-align: center;align-items: center;height: 100%;margin-top: 30vh;font-size: 2vw;animation: fadein 0.5s;}@keyframes fadein {from {opacity: 0;}to {opacity: 1;}}.swipe-fill {display: inline-block;padding: 6px 15px;border: 2px black solid;text-align: center;text-decoration: none;color: black;background: white;position: relative;overflow: hidden;transition: color 0.25s ease-in-out, border-color 0.25s ease-in-out;z-index: 1;border-radius: 0px;}.swipe-fill:before {content: \"\";position: absolute;top: 0;left: 0;width: 100%;height: 100%;background: #666;transition: transform 0.25s ease-in-out;z-index: -1;}.swipe-fill--up:before {transform: translate3d(0, 100%, 0);}.swipe-fill--down:before {transform: translate3d(0, -100%, 0);}.swipe-fill--left:before {transform: translate3d(-100%, 0, 0);}.swipe-fill--right:before {transform: translate3d(100%, 0, 0);}.swipe-fill:hover {color: white;border: 2px black solid;}.swipe-fill:hover:before {transform: translate3d(0, 0, 0);}input {font-size:18px;padding:10px 10px 10px 5px;width:300px;border:none;border-bottom:1px solid #757575;}input:focus {outline:none;}";

	try {
		fs.writeFile(dir + "/style.css", css, err => {
			if(err)
				console.error(err);
			// else
				// console.log("SUCC CSS");
		});
	}
	catch(err) {
		console.error(err);
	}

	for(var i = 0; i < data.pages.length; i++) {
		// create the subpages in strings first
		var pageTemp = "<!DOCTYPE html><html><head><title>" + data.pages[i].page_num + "</title><link rel=\"stylesheet\" type=\"text/css\" href=\"./style.css\" /><script type=\"text/javascript\">";
		var strFunction = "function get() {\nvar url = window.location.search;\nvar urlParams = new URLSearchParams(url);";
		// console.log(data.pages[i]);
		let paramsArr = []; // 0-index is full expression, 1-index is only variable name, 2-index is whether the variable is an input or already defined
		if(data.pages[i].variables.length > 0) {
			for(var h = 0; h < data.pages[i].variables.length; h++) {
				var toMatch = data.pages[i].variables[h].match(/[=+*\/-]/g); // check variables that have assignments
				if(toMatch != null) {
					var operatorIndex = data.pages[i].variables[h].indexOf(toMatch[0]);
					var currentVariable = data.pages[i].variables[h].substring(0, operatorIndex);

					var enclosed = "{" + currentVariable + "}"; // this is for printing the input
					var enclosedRegex = new RegExp(enclosed, "g");
					var enclosedInput = "{" + currentVariable + "=input}"; // this is for asking the input
					var enclosedInputRegex = new RegExp(enclosedInput, "g");
					var checkVar = data.pages[i].content.includes(enclosed); // this checks if {var} is present
					var checkVarInput = data.pages[i].content.includes(enclosedInput); // this checks if {var=input} is present
					var toChange = "<span class=\"" + currentVariable + "0\"></span>";
					var toChangeInput = "<input id=\"" + currentVariable + "0input\" oninput=\"handle" + currentVariable + "0f()\" />";
					data.pages[i].content = data.pages[i].content.replace(enclosedRegex, toChange);
					data.pages[i].content = data.pages[i].content.replace(enclosedInputRegex, toChangeInput);
					if(data.pages[i].variables[h][operatorIndex] == "=") {
						if(data.pages[i].variables[h].substring(operatorIndex+1).toLowerCase() == "input") { // if right-hand of the equal sign is an "input"
							let catchVar = currentVariable + "0=\"\""; // add 0 to the end to catch if reserved words are used as variable names
							pageTemp += "var " + catchVar + ";\n";
							pageTemp += "function handle" +
								catchVar.slice(0, -3) +
								"f() {\n" + catchVar.slice(0,-3) + " = document.getElementById(\"" +
								catchVar.slice(0,-3) +
								"input\").value;}";
								strFunction += "if(urlParams.get(\"" + catchVar.slice(0,-3) + "\") != null)" + 
									catchVar.slice(0,-3) +
									" = urlParams.get(\"" +
									catchVar.slice(0,-3) +
									"\");";
							if(checkVar) {
								strFunction += catchVar.slice(0,-3) + 
									"_arr=document.getElementsByClassName(\"" +
									catchVar.slice(0,-3) + "\");" +
									"for(let i in " + 
									catchVar.slice(0,-3) + "_arr)" +
									catchVar.slice(0,-3) + "_arr[i].innerHTML = " +
									catchVar.slice(0,-3) + ";";

								strFunction += "document.getElementById(\"" +
									catchVar.slice(0,-3) +
									"\").innerHTML = " +
									catchVar.slice(0,-3) + ";";
							}
							paramsArr.push([catchVar, data.pages[i].variables[h].substring(0, operatorIndex), "input"]);
							// paramsArr.push([x, y, "input"]);
						}
						else if(data.pages[i].variables[h][operatorIndex+1] == '"') { //variable is a string
							let catchVar1 = currentVariable + "0";
							let catchVar = catchVar1 + data.pages[i].variables[h].substring(operatorIndex); // add 0 to the end to catch if reserved words are used as variable names
							pageTemp += "var " + catchVar + ";\n";
								strFunction += "if(urlParams.get(\"" + catchVar1 + "\") != null)" +
									currentVariable +
									"0 = urlParams.get(\"" +
									currentVariable +
									"0\");";
							if(checkVar) {
								strFunction += currentVariable + 
									"0_arr=document.getElementsByClassName(\"" +
									currentVariable + "0\");" +
									"for(let i in " + 
									currentVariable + "0_arr)" +
									currentVariable + "0_arr[i].innerHTML = " +
									currentVariable + "0;";
							}
							paramsArr.push([catchVar, data.pages[i].variables[h].substring(0, operatorIndex), "string"]);
						}
						else { // if variable is a number
							let catchVar = currentVariable + "0" + data.pages[i].variables[h].substring(operatorIndex); // add 0 to the end to catch if reserved words are used as variable names
							pageTemp += "var " + catchVar + ";\n";
								strFunction += "if(urlParams.get(\"" + catchVar.slice(0,-3) + "\") != null)" +
									currentVariable +
									"0 = urlParams.get(\"" +
									currentVariable +
									"0\");";
							if(checkVar) {
								strFunction += currentVariable + 
									"0_arr=document.getElementsByClassName(\"" +
									currentVariable + "0\");" +
									"for(let i in " + 
									currentVariable + "0_arr)" +
									currentVariable + "0_arr[i].innerHTML = " +
									currentVariable + "0;";
							}
							paramsArr.push([catchVar, data.pages[i].variables[h].substring(0, operatorIndex), "number"]);
						}
					}
					// add the conditions for number operations (+-*/) here
					else if(data.pages[i].variables[h][operatorIndex] == "+") {
						let catchVar = currentVariable + "0=0"; // add 0 to the end to catch if reserved words are used as variable names
						pageTemp += "var " + catchVar + ";\n";
							strFunction += currentVariable +
								"0 = urlParams.get(\"" +
								currentVariable +
								"0\");\n";
							strFunction += currentVariable +
								"0 = parseInt(" + currentVariable +
								"0) + " + // addition
								data.pages[i].variables[h].substring(operatorIndex+1) + ";";
						if(checkVar) {
							strFunction += currentVariable + 
								"0_arr=document.getElementsByClassName(\"" +
								currentVariable + "0\");" +
								"for(let i in " + 
								currentVariable + "0_arr)" +
								currentVariable + "0_arr[i].innerHTML = " +
								currentVariable + "0;";
						}
						paramsArr.push([catchVar, data.pages[i].variables[h].substring(0, operatorIndex), "number"]);
					}
					else if(data.pages[i].variables[h][operatorIndex] == "-") {
						let catchVar = currentVariable + "0=0"; // add 0 to the end to catch if reserved words are used as variable names
						pageTemp += "var " + catchVar + ";\n";
							strFunction += currentVariable +
								"0 = urlParams.get(\"" +
								currentVariable +
								"0\");\n";
							strFunction += currentVariable +
								"0 = parseInt(" + currentVariable +
								"0) - " + // subtraction
								data.pages[i].variables[h].substring(operatorIndex+1) + ";";
						if(checkVar) {
							strFunction += currentVariable + 
								"0_arr=document.getElementsByClassName(\"" +
								currentVariable + "0\");" +
								"for(let i in " + 
								currentVariable + "0_arr)" +
								currentVariable + "0_arr[i].innerHTML = " +
								currentVariable + "0;";
						}
						paramsArr.push([catchVar, data.pages[i].variables[h].substring(0, operatorIndex), "number"]);
					}
					else if(data.pages[i].variables[h][operatorIndex] == "*") {
						let catchVar = currentVariable + "0=0"; // add 0 to the end to catch if reserved words are used as variable names
						pageTemp += "var " + catchVar + ";\n";
							strFunction += currentVariable +
								"0 = urlParams.get(\"" +
								currentVariable +
								"0\");\n";
							strFunction += currentVariable +
								"0 = parseInt(" + currentVariable +
								"0) * " + // multiplication
								data.pages[i].variables[h].substring(operatorIndex+1) + ";";
						if(checkVar) {
							strFunction += currentVariable + 
								"0_arr=document.getElementsByClassName(\"" +
								currentVariable + "0\");" +
								"for(let i in " + 
								currentVariable + "0_arr)" +
								currentVariable + "0_arr[i].innerHTML = " +
								currentVariable + "0;";
						}
						paramsArr.push([catchVar, data.pages[i].variables[h].substring(0, operatorIndex), "number"]);
					}
					else if(data.pages[i].variables[h][operatorIndex] == "/") {
						let catchVar = currentVariable + "0=0"; // add 0 to the end to catch if reserved words are used as variable names
						pageTemp += "var " + catchVar + ";\n";
							strFunction += currentVariable +
								"0 = urlParams.get(\"" +
								currentVariable +
								"0\");\n";
							strFunction += currentVariable +
								"0 = parseInt(" + currentVariable +
								"0) / " + // division
								data.pages[i].variables[h].substring(operatorIndex+1) + ";";
						if(checkVar) {
							strFunction += currentVariable + 
								"0_arr=document.getElementsByClassName(\"" +
								currentVariable + "0\");" +
								"for(let i in " + 
								currentVariable + "0_arr)" +
								currentVariable + "0_arr[i].innerHTML = " +
								currentVariable + "0;";
						}
						paramsArr.push([catchVar, data.pages[i].variables[h].substring(0, operatorIndex), "number"]);
					}
				}
				else {
					var enclosed = "{" + data.pages[i].variables[h] + "}"; // this is for printing the input
					var enclosedRegex = new RegExp(enclosed, "g");
					var checkVar = data.pages[i].content.includes(enclosed); // this checks if {var} is present
					var toChange = "<span class=\"" + data.pages[i].variables[h] + "0\"></span>";
					data.pages[i].content = data.pages[i].content.replace(enclosedRegex, toChange);

					pageTemp += "var " + data.pages[i].variables[h] + "0;\n"; // add 0 to the end to catch if reserved words are used as variable +names
						strFunction += data.pages[i].variables[h] +
							"0 = urlParams.get(\"" +
							data.pages[i].variables[h] +
							"0\");";
					if(checkVar) {
						strFunction += data.pages[i].variables[h] + 
							"0_arr=document.getElementsByClassName(\"" +
							data.pages[i].variables[h] + "0\");" +
							"for(let i in " + 
							data.pages[i].variables[h] + "0_arr)" +
							data.pages[i].variables[h] + "0_arr[i].innerHTML = " +
							data.pages[i].variables[h] + "0;";
					}
					paramsArr.push([data.pages[i].variables[h] + "0", data.pages[i].variables[h] + "0", "number"]); // defaults to a number input
				}
			}
		}
		var childArr = [];
		for(var j = 0; j < data.pages.length; j++) {
			if(data.pages[j].prev_page == data.pages[i].page_num) {
				childArr.push(data.pages[j]);
			}
		}
		var str = "";

		// 2 types:
		//	If array has more than one element, they are decision nodes
		//	Else they are text nodes
		if(childArr.length > 1) { // decision nodes
			for(var j = 0; j < childArr.length; j++) {
				str += "function next" +
					childArr[j].page_num +
					"f() {\nvar str = \"" +
					childArr[j].page_num +
					".html?";
				for(var jj = 0; jj < paramsArr.length; jj++) {
					if(paramsArr[jj][2] == "number") {
						if(paramsArr[jj][1][paramsArr[jj][1].length-1] == "0")
							str += paramsArr[jj][1] + "=\" + " + paramsArr[jj][1] + " + \"&"
						else
							str += paramsArr[jj][1] + "0=\" + " + paramsArr[jj][1] + "0 + \"&"
					}
					else if(paramsArr[jj][2] == "string") {
						if(paramsArr[jj][1][paramsArr[jj][1].length-1] == "0")
							str += paramsArr[jj][1] + "=\" + " + paramsArr[jj][1] + "0 + \"&"
						else
							str += paramsArr[jj][1] + "0=\" + " + paramsArr[jj][1] + "0 + \"&"
					}
					else if(paramsArr[jj][2] == "input") {
						if(paramsArr[jj][1][paramsArr[jj][1].length-1] == "0")
							str += paramsArr[jj][1] + "=\" + " + paramsArr[jj][1] + "0input.value + \"&"
						else
							str += paramsArr[jj][1] + "0=\" + " + paramsArr[jj][1] + "0input.value + \"&"
					}
				}
				str = str.slice(0, -1) // removes the extra & at the end of the link
				str += "\";\n" +
					"document.getElementById(\"next" +
					childArr[j].page_num +
					"\").setAttribute(\"href\", str);}\n"
			}
		}
		else if(childArr.length == 1) { // text node
			str += "function next" +
			childArr[0].page_num +
			"f() {\nvar str = \"" +
			childArr[0].page_num +
			".html?";
			for(var jj = 0; jj < paramsArr.length; jj++) {
				if(paramsArr[jj][2] == "number") {
					if(paramsArr[jj][1][paramsArr[jj][1].length-1] == "0")
						str += paramsArr[jj][1] + "=\" + " + paramsArr[jj][1] + " + \"&"
					else
						str += paramsArr[jj][1] + "0=\" + " + paramsArr[jj][1] + "0 + \"&"
				}
				else if(paramsArr[jj][2] == "string") {
					if(paramsArr[jj][1][paramsArr[jj][1].length-1] == "0")
						str += paramsArr[jj][1] + "=\" + " + paramsArr[jj][1] + "0 + \"&"
					else
						str += paramsArr[jj][1] + "0=\" + " + paramsArr[jj][1] + "0 + \"&"
				}
				else if(paramsArr[jj][2] == "input") {
					if(paramsArr[jj][1][paramsArr[jj][1].length-1] == "0")
						str += paramsArr[jj][1] + "=\" + " + paramsArr[jj][1] + "0input.value + \"&"
					else
						str += paramsArr[jj][1] + "0=\" + " + paramsArr[jj][1] + "0input.value + \"&"
				}
			}
			str = str.slice(0, -1) // removes the extra & at the end of the link
			str += "\";\n" +
				"document.getElementById(\"next" +
				childArr[0].page_num +
				"\").setAttribute(\"href\", str);}\n"
		}
		if(data.pages[i].skipto != -1) {
			str += "function next" +
			data.pages[i].skipto +
			"f() {\nvar str = \"" +
			data.pages[i].skipto +
			".html?";
			for(var jj = 0; jj < paramsArr.length; jj++) {
				if(paramsArr[jj][2] == "number") {
					if(paramsArr[jj][1][paramsArr[jj][1].length-1] == "0")
						str += paramsArr[jj][1] + "=\" + " + paramsArr[jj][1] + " + \"&"
					else
						str += paramsArr[jj][1] + "0=\" + " + paramsArr[jj][1] + "0 + \"&"
				}
				else if(paramsArr[jj][2] == "string") {
					if(paramsArr[jj][1][paramsArr[jj][1].length-1] == "0")
						str += paramsArr[jj][1] + "=\" + " + paramsArr[jj][1] + "0 + \"&"
					else
						str += paramsArr[jj][1] + "0=\" + " + paramsArr[jj][1] + "0 + \"&"
				}
				else if(paramsArr[jj][2] == "input") {
					if(paramsArr[jj][1][paramsArr[jj][1].length-1] == "0")
						str += paramsArr[jj][1] + "=\" + " + paramsArr[jj][1] + "0input.value + \"&"
					else
						str += paramsArr[jj][1] + "0=\" + " + paramsArr[jj][1] + "0input.value + \"&"
				}
			}
			str = str.slice(0, -1) // removes the extra & at the end of the link
			str += "\";\n" +
				"document.getElementById(\"next" +
				data.pages[i].skipto +
				"\").setAttribute(\"href\", str);}\n"
		}
		// conditions
		let modifiedExp = "";
		if(data.pages[i].variableConditions.length > 0)
			// console.log(data.pages[i].variableConditions)
		for(let count = 0; count < data.pages[i].variableConditions.length; count++) {
			let expression = data.pages[i].variableConditions[count][0];
			let linkTo = data.pages[i].variableConditions[count][1];

			let arrToMatch = expression.match(/[!><=]/g); // check variables that have comparison operators
			let indexOf = expression.indexOf(arrToMatch[0]);
			let currentVariable = expression.substring(0, indexOf);
			if(arrToMatch[0] == "=")
				modifiedExp = currentVariable + "0=" + expression.substring(indexOf);
			else
				modifiedExp = currentVariable + "0" + expression.substring(indexOf);

			if(linkTo != "None") {
				strFunction += "if (" + modifiedExp + ") {var all_links = document.querySelectorAll(\"a\");for(var i=0; i<all_links.length; i++){all_links[i].style=\"display: none\";}";
				strFunction += "var newNext=document.createElement(\"a\");var link=document.createTextNode(\"Next\");newNext.appendChild(link);newNext.title=\"Next\";newNext.className=\"swipe-fill swipe-fill--up\";newNext.href=\"" + linkTo + ".html?\" + \"";
				for(var jj = 0; jj < paramsArr.length; jj++) {
					if(paramsArr[jj][2] == "number") {
						if(paramsArr[jj][1][paramsArr[jj][1].length-1] == "0")
							strFunction += paramsArr[jj][1] + "=\" + " + paramsArr[jj][1] + " + \"&"
						else
							strFunction += paramsArr[jj][1] + "0=\" + " + paramsArr[jj][1] + "0 + \"&"
					}
					else if(paramsArr[jj][2] == "string") {
						if(paramsArr[jj][1][paramsArr[jj][1].length-1] == "0")
							strFunction += paramsArr[jj][1] + "=\" + " + paramsArr[jj][1] + "0string.value + \"&"
						else
							strFunction += paramsArr[jj][1] + "0=\" + " + paramsArr[jj][1] + "0string.value + \"&"
					}
					else if(paramsArr[jj][2] == "input") {
						if(paramsArr[jj][1][paramsArr[jj][1].length-1] == "0")
							strFunction += paramsArr[jj][1] + "=\" + " + paramsArr[jj][1] + "0input.value + \"&"
						else
							strFunction += paramsArr[jj][1] + "0=\" + " + paramsArr[jj][1] + "0input.value + \"&"
					}
				}
				strFunction = strFunction.slice(0, -1) // removes the extra & at the end of the link
				strFunction += "\";document.body.append(newNext)}";
			}
			// console.log(childArr);
		}
		if(childArr.length > 0) {
			for(let num = 0; num < childArr.length; num++) {
				if(childArr[num].variableConditions.length > 0) {
					for(let num1 = 0; num1 < childArr[num].variableConditions.length; num1++) {
						if(childArr[num].variableConditions[num1][2] == "Hide") {
							let expression = childArr[num].variableConditions[num1][0];
							let arrToMatch = expression.match(/[!><=]/g); // check variables that have comparison operators
							let indexOf = expression.indexOf(arrToMatch[0]);
							let currentVariable = expression.substring(0, indexOf);
							let modifiedExp = "";
							if(arrToMatch[0] == "=")
								modifiedExp = currentVariable + "0=" + expression.substring(indexOf);
							else
								modifiedExp = currentVariable + "0" + expression.substring(indexOf);
							strFunction += "if(" + modifiedExp + ") { document.getElementById(\"next" + childArr[num].page_num + "\").style.display = \"none\";}"
						}
					}
				}
			}
		}

		strFunction += "}";
		strFunction += str;
		pageTemp += strFunction;
		if(data.pages[i].decision == "Y")
			pageTemp += "</script></head><body onload=\"get()\" style=\"text-align: center;\"><div class=\"w3-animate-opacity\" style=\"font-style: italic\">";
		else
			pageTemp += "</script></head><body onload=\"get()\" style=\"text-align: center\"><div class=\"w3-animate-opacity\">";
		data.pages[i].content = data.pages[i].content.replace(/''/g, "'");
		data.pages[i].content = data.pages[i].content.replace(/\n/g, "<br />");
		pageTemp += data.pages[i].content;
		pageTemp += "</div><br/>";
		if(childArr.length > 0){
			for(var j = 0; j < childArr.length; j++) {
				if(childArr.length == 1)	var link = "Next";
				else	var link = childArr[j].content.replace(/''/g,"'");
					if(link != "") {
						pageTemp += "<a class=\"swipe-fill swipe-fill--up\" id=\"next" + childArr[j].page_num + "\" href=\"#\" onclick=\"next" +
						childArr[j].page_num +
						"f()\">" +
						link +
						"</a><br />";
					}
			}
		}
		if(data.pages[i].skipto != -1){
			var skipto = data.pages[i].skipto;
			// console.log(skipto);
			var actualSkipItem = 0;
			for(let count = 0; count < data.pages.length; count++) {
				if(data.pages[count].page_num == skipto) {
					actualSkipItem = data.pages[count];
					break;
				}
			}
			var link = actualSkipItem.content.replace(/''/g,"'");
			if(childArr.length == 0)	link = "Next";
			pageTemp += "<a class=\"swipe-fill swipe-fill--up\" id=\"next" + actualSkipItem.page_num + "\" href=\"#\" onclick=\"next" +
			actualSkipItem.page_num +
			"f()\">" +
			link +
			"</a><br />";
		}
		if(data.pages[i].nodeSound.length > 1) {
			pageTemp += "<audio autoplay src=\"" + data.pages[i].nodeSound + "\" type=\"audio/wav\"></audio>"
		}
		pageTemp += "</body></html>"
		// console.log(data.pages[i].content);
		// console.log(i + "\n");
		try {
			fs.writeFile(dir+"/" + data.pages[i].page_num + ".html", pageTemp, err => {
				if(err)
					console.error(err);
			});
		}
		catch(err) {
			console.error(err);
		}
	}
	// console.log("Successful");
	result(null, "OK");
}

module.exports = Game;