import React, { Component } from 'react';
import axios from 'axios';
// import { Tree } from 'react-d3-tree';
import TreeEditor from 'react-d3-tree-editor';

import { SERVER } from '../config.js';

import '../style.css';

class GameInterface extends Component {
	constructor(props) {
		super(props);

		this.state = {
			id: '',
			name: '',
			alias: '',
			pages: [],
			data: '',
			loading: true,
		}

		this.treeRef = null;

		this.treeConfig = {
			//the d3 tree config 
			margin: {
				top: 20,
				right: 120,
				bottom: 20,
				left: 120
			},
			textMargin: 20,
			duration: 750,
			nodeSize: [40, 70]
		}

		this.loadGameInterface = this.loadGameInterface.bind(this);
		this.formatData = this.formatData.bind(this);
		this.click = this.click.bind(this);
		this.updateTree = this.updateTree.bind(this);
		this.printData = this.printData.bind(this);
		this.saveData = this.saveData.bind(this);
		this.treeRefView = this.treeRefView.bind(this);
		this.findParent = this.findParent.bind(this);
		this.compare = this.compare.bind(this);
		this.updateName = this.updateName.bind(this);

		this.convertTreeToList = this.convertTreeToList.bind(this);

		this.resetModified = this.resetModified.bind(this);
		this.findNode = this.findNode.bind(this);
		this.openModal = this.openModal.bind(this);
		this.updateID = this.updateID.bind(this);
		this.updateSkipID = this.updateSkipID.bind(this);
		this.updateSkipIDCondition = this.updateSkipIDCondition.bind(this);
		this.addCondition = this.addCondition.bind(this);
		this.deleteCondition = this.deleteCondition.bind(this);
		this.changeConditionVisibility = this.changeConditionVisibility.bind(this);

		this.loadGameInterface();
	}

	loadGameInterface(e) {
		let gameName = sessionStorage.getItem("gameName");
		window.addEventListener('storage', function(e){
			if(e.storageArea === sessionStorage){
				alert("You have modified something that shouldn't be modified. You will now be logged out.");
				sessionStorage.clear();
				const element = document.createElement("a");
				element.href = "/";
				document.body.appendChild(element);
				element.click();
			}
			// else, event is caused by an update to localStorage, ignore it
		});
		axios.get(SERVER + '/game/' + gameName)
			.then((response) => response.data)
			.then((result) => {
				console.log(result)
				this.setState({
					id: result[1].id,
					name: result[1].name,
					alias: result[1].alias,
					pages: result[0],
					variables: result[2],
					variableConditions: result[3],
				});
				console.log(this.state);
				console.log(this.state.pages);
				this.state.pages.sort(this.compare);
				this.formatData();
			})
			.catch((e) => {
				console.log(e);
			});
	}

	findParent(arr, query) {
		for(var i in arr) {
			if(arr[i].attributes.id === query) {
				var temp = arr[i];
				return temp;
			} else {
				if(arr[i].children === []){
					return undefined;
				}
				else {
					this.findParent(arr[i].children, query);
				}
			}
		}
	}

	findNode(currentnode, id) {
		let result = undefined;

		// if (result !== undefined && currentnode.attributes.id === id){
		if (currentnode.attributes.id === id){
			result = currentnode;
		}
		// if (result !== undefined && currentnode.children) {
		if (currentnode.children) {
			currentnode.children.forEach(c => {
				if (!result) result = this.findNode(c, id)
			})
		}
		return result;
	}

	resetModified(currentnode) {
		currentnode.attributes.modified = 0;
		// let toReset = this.findNode(this.treeRef._data, currentnode.id);
		// toReset.attributes.modified = 0;

		if (currentnode.children) {
			currentnode.children.forEach(c => {
				this.resetModified(c)
			})
		}
	}

	async updateSkipID(currentnode) {
		if(currentnode.attributes.skipto !== -1 && currentnode.attributes.modified === 0) {
			console.log(currentnode);
			var newSkip = this.findNode(this.treeRef._data, currentnode.attributes.skipto);
			console.log(newSkip);
			if(newSkip === undefined) {
				alert("This item's skip value has been deleted. Skip value reset.")
				currentnode.attributes.skipto = -1;
			}
			else	currentnode.attributes.skipto = newSkip.id;
			currentnode.attributes.modified = 1;
		}
		if (currentnode.children) {
			currentnode.children.forEach(c => {
				this.updateSkipID(c)
			})
		}
	}

	async updateSkipIDCondition(currentnode) {
		if(currentnode.attributes.variableConditions !== undefined) {
			if(currentnode.attributes.variableConditions.length > 0) {
				for(let i = 0; i < currentnode.attributes.variableConditions.length; i++) {
					if(currentnode.attributes.variableConditions[i][1] === "None") {
						currentnode.attributes.variableConditions[i][1] = "None";
						continue;
					}
					var newSkip = this.findNode(this.treeRef._data, parseInt(currentnode.attributes.variableConditions[i][1]));
					if(newSkip === undefined) {
						alert("This item's skip conditions encountered an error.")
						currentnode.attributes.variableConditions[i][1] = "";
					}
					else	currentnode.attributes.variableConditions[i][1] = newSkip.id;
				}
			}
		}
		if (currentnode.children) {
			currentnode.children.forEach(c => {
				this.updateSkipID(c)
			})
		}
	}

	updateID(currentnode) {
		currentnode.attributes.id = currentnode.id;
		if(currentnode.hasOwnProperty("parent"))
			currentnode.attributes.prev_page = currentnode.parent.id;
		if (currentnode.children) {
			currentnode.children.forEach(c => {
				this.updateID(c)
			})
		}
	}

	// sorting for page_num before they get translated to a tree
	// Modified from source: https://stackoverflow.com/a/1129270
	compare(a, b) {
		if (a.page_num < b.page_num) {
			return -1;
		}
		if (a.page_num >= b.page_num) {
			return 1;
		}
		return 0;
	}

	formatData(event) {
		var tree = "";
		var arrsort = [];
		// console.log(arrsort); // WTF THIS THING IS INIITIALIZED???????????
		for(var key in this.state.pages) {
			var scheme = {
				"name": "",
				attributes: {
					"id": "",
					"title": "",
					"decision": "",
					"prev_page": "",
					"depth": "",
					"skipto": -1,
					"variables": [],
					"variableConditions": [],
					modified: 0,
				},
				"children": []
			}
			scheme.name = this.state.pages[key].content;
			scheme.name = scheme.name.replace(/''/g, "'"); // change the quotes in the entries saved in the database
			scheme.attributes.id = this.state.pages[key].page_num;
			scheme.attributes.title = this.state.pages[key].title;
			scheme.attributes.decision = this.state.pages[key].decision;
			scheme.attributes.prev_page = this.state.pages[key].prev_page;
			scheme.attributes.depth = this.state.pages[key].depth;
			scheme.attributes.skipto = this.state.pages[key].skipto;
			scheme.attributes.variables = this.state.pages[key].variables;
			scheme.attributes.variableConditions = this.state.pages[key].variableConditions;
			arrsort.push(scheme);
		}
		var count = 1;
		console.log(arrsort);
		tree = this.findParent(arrsort, count);
		console.log(tree);
		var depth = 1;
		for(var i in arrsort) {
			if(arrsort[i].attributes.depth === depth) {
				tree.children.push(arrsort[i]);
				count++;
			}
		}
		depth++;
		while(arrsort.length > count) {
			for(let i in arrsort) {
				if(arrsort[i].attributes.depth === depth) {
					var temp = this.findNode(tree, arrsort[i].attributes.prev_page);
					temp.children.push(arrsort[i]);
					count++;
				}
			}
			depth++;
		}
		console.log(tree);

		// add the variables to every node
		for(let i in this.state.variables) {
			var temp2 = this.findNode(tree, this.state.variables[i].page_num_id);
			if(temp2.attributes.variables === undefined) {
				temp2.attributes.variables = [this.state.variables[i].variable_content];
			}
			else	temp2.attributes.variables.push(this.state.variables[i].variable_content);
		}

		// add the conditions to every node
		for(let i in this.state.variableConditions) {
			var temp3 = this.findNode(tree, this.state.variableConditions[i].page_num_id);
			let tempConditionArr = this.state.variableConditions[i].condition_content.split(",");
			if(temp3.attributes.variableConditions === undefined) {
				temp3.attributes.variableConditions = [tempConditionArr];
			}
			else	temp3.attributes.variableConditions.push(tempConditionArr);
		}
		this.setState({
			data: tree,
			loading: false
		});
		console.log(this.state.data);
		return tree;
	}

	/**
	*  Pre-order tree traversal visits each node using stack. 
	*  Checks if leaf node based on children === null otherwise 
	*  pushes all children into stack and continues traversal. 
	*  hashMap object literal used for deduping.
	*  @param root - deserialized JSON root to begin traversal
	*  @returns array  - final array of nodes in order with no dups
	*/
	// Modified function based on https://danmartensen.svbtle.com/converting-a-tree-to-a-list-in-javascript
	convertTreeToList(root) {
	    var stack = [], array = [];
	    stack.push(root);

	    while(stack.length !== 0) {
	        var node = stack.pop();
	        var nodeAdjust = node.name.replace(/'/g, "''") // prevents errors from appearing is a user uses apostrophe in the content
	        var entry = {
				game_id: this.state.id,
				title: "",
				content: nodeAdjust,
				decision: "",
				page_num: node.id,
				prev_page: 0,
				depth: node.depth,
				skipto: -1,
				variables: [],
				variableConditions: [],
			}
			if (node.attributes.title !== undefined)
				entry.title = node.attributes.title;
			if (node.attributes.decision !== undefined)
				entry.decision = node.attributes.decision;
			if (node.parent !== undefined) { // Not the root node
				entry.prev_page = node.parent.id;
				if (node.parent.children.length > 1)
					entry.decision = "Y";
				else	entry.decision = "N";
			}
			else	entry.decision = "N"; // There can only be one root node, so this can't be a decision node.
			if (node.skipto !== -1)
				entry.skipto = node.attributes.skipto;
			if(node.attributes.variables !== undefined)
				entry.variables = node.attributes.variables;
			if(node.attributes.variableConditions !== undefined)
				entry.variableConditions = node.attributes.variableConditions;
	        array.push(entry);
	        if(node.children === undefined || node.children.length === 0)
	            continue;
	        else {
	            for(var i = node.children.length - 1; i >= 0; i--) {
	                stack.push(node.children[i]);
	            }
	        }
	    }
	    return array;
	}

	saveData(e) {
		this.updateSkipID(this.treeRef._data);
		this.updateSkipIDCondition(this.treeRef._data);
		this.updateID(this.treeRef._data);

		this.setState({
			data: this.treeRef._data
		});
		var pagesFormat = [];
		var entry = this.treeRef._data;
		console.log(entry);
		pagesFormat = this.convertTreeToList(entry);
		console.log(pagesFormat);
		axios.post(SERVER + '/game/save/' + this.state.name, {
			id: this.state.id,
			name: this.state.name,
			alias: this.state.alias,
			pages: pagesFormat,
		})
			.then(res => {
				console.log(res.data);
				alert("Data saved");
			})
			.catch((e) => {
				console.log("Failed to save data.")
			});
	}

	treeRefView(e) {
		// this.treeRef._data = this.state.data;
		// this.treeRef.update(e);
		// console.log("Data reset");
		console.log(this.treeRef);
	}

	click(event) {
		console.log(event);
		this.setState({ data: event });
		console.log(this.state.data)
	}

	updateTree(event) {		
		console.log(event);
	}

	printData(event) {
		console.log(this.state);
		console.log(this.treeRef._data);
	}

	addElementModel = (d) => {
	  console.log('addElementModel');
	  //will be fired for opening a model edit node data
	}


	filterTextName = (d) => {
	  //will be fired for each element once to decide which property be used to display the name 
	  if(d.name.length > 25) {
	  	return d.name.substring(0,25) + "...";
	  }
	  else
	  	return d.name;
	}


	contextMenuOpen = async (d) => {
	  console.log('contextMenuOpen');
	  //will be fired when context menu opened
	  this.updateSkipID(this.treeRef._data)
	  this.updateSkipIDCondition(this.treeRef._data);
	  this.updateID(this.treeRef._data);
	  this.resetModified(this.treeRef._data);
	}

	contextMenuClose = (d) => {
	  console.log('contextMenuClose');
	  //will be fired when context menu closed
	}

	selectImageLink = (d) => {
	  //will be fired once for each element to decide the icon for that element
	  return "http://mojedelo.webfactional.com/img/ikone/mdikona4.png"
	}

	getContextMenu = (e) => {
	  //will be fired on each element for attaching a context menu
	  return [{
	          title: 'View item details',
	          action: () => {
	          	console.log(e);
	          	// this.updateSkipID(this.treeRef._data);
	          	// this.updateSkipIDCondition(this.treeRef._data);
	          	// this.updateID(this.treeRef._data);
	          	this.openModal("view", e, this.treeRef);
	          },
	          enabled: true
	      },
	      {
	          title: 'Add item',
	          action: () => {
	          	// this.updateSkipID(this.treeRef._data);
	          	// this.updateSkipIDCondition(this.treeRef._data);
	          	// this.updateID(this.treeRef._data);
	          	this.openModal("add", e, this.treeRef);
	          },
	          enabled: true
	      },
	      {
	          title: 'Delete item',
	          action: () => {
	          	// this.updateSkipID(this.treeRef._data);
	          	// this.updateSkipIDCondition(this.treeRef._data);
	          	// this.updateID(this.treeRef._data);
	          	this.openModal("delete", e, this.treeRef);
	          },
	          enabled: true
	      },
	      {
	          title: 'Edit item',
	          action: () => {
	           //  this.updateSkipID(this.treeRef._data);
	           //  this.updateSkipIDCondition(this.treeRef._data);
	          	// this.updateID(this.treeRef._data);
	            this.openModal("edit", e, this.treeRef);
	      	  },
	      	  enabled: true
	      },
	      {
	          title: 'Delete children',
	          action: () => {
	          	// this.updateSkipID(this.treeRef._data);
	          	// this.updateSkipIDCondition(this.treeRef._data);
	          	// this.updateID(this.treeRef._data);
	          	this.openModal("deleteChildren", e, this.treeRef);
	          },
	          enabled: true
	      },
	      {
	          title: 'Expand all',
	          action: () => {
	          	this.treeRef.expandAllElements(e);
	          	this.treeRef.update(e);
	          },
	          enabled: true
	      },
	      {
	          title: 'Collapse all',
	          action: () => {
	          	this.treeRef.collapseAllElements(e);
	          	this.treeRef.update(e);
	          },
	          enabled: true
	      },

	  ];
	}

	treeRenderedCallback = (d) => {
	  console.log('treeRenderedCallback');
	  this.treeRef.expandAllElements(this.treeRef._data);
	  //will be fired when tree finish render
	}

	openModal(type, event, treeRef) {
		var modal = document.getElementById("myModal");
		var content = document.getElementById("contentPlaceholder");
		var nodeContent = document.getElementById("nodeContent");
		var nodeTitle = document.getElementById("nodeTitle");
		var inherit = document.getElementById("varInherit");
		var vars = document.getElementById("varName");

		var span = document.getElementsByClassName("close")[0]; // Get the <span> element that closes the modal
		var confirm = document.getElementById("confirmBtn");
		var cancel = document.getElementById("cancelBtn");
		var tempArr = this.convertTreeToList(this.treeRef._data);
		if(type === "delete" || type === "deleteChildren") {
			modal = document.getElementById("modalDelete");
			content = document.getElementById("deletecontentPlaceholder");
			confirm = document.getElementById("confirmBtnDelete");
			cancel = document.getElementById("cancelBtnDelete");
			span = document.getElementsByClassName("close")[1];
		}
		if(type === "view") {
			modal = document.getElementById("modalView");
			content = document.getElementById("nodeInformation");
			cancel = document.getElementById("cancelBtnView");
			span = document.getElementsByClassName("close")[2];
		}

		modal.style.display = "block";

		if(type === "add") {
			if(event.attributes.skipto !== -1) {
				alert("You can no longer add another child node to a skip node.");
				modal.style.display = "none";
			}
			else {
				let options = document.getElementById("skipChoice");
				for (let i = (options.options.length)-1; i >= 0; i--) { // This clears options in case there is a change in the tree
					options.options[i] = null;
				}
				let option = document.createElement("option");
				option.text = "None";
				options.add(option);
				for(let i in tempArr) {
					option = document.createElement("option");
					option.text = tempArr[i].page_num + ": " + tempArr[i].title;
					option.value = tempArr[i].page_num;
					if(tempArr[i].title.length > 20) {
						let str = tempArr[i].page_num + ": " + tempArr[i].title;
						option.text = str.substring(0,20) + "...";
					}
					options.add(option);
				}

				// if parent has variables
				console.log(event);
				if(event.attributes.variables !== undefined) {
					inherit.textContent = " (Parent node's variables have been inherited.)";
					vars.value = event.attributes.variables;
					vars.value = vars.value.replace(/input/g, "");
					vars.value = vars.value.replace(/[-+*/=0-9]/g, "");
					this.changeConditionVisibility(event,"temp");
				}
				else {
					let vars = document.getElementById("varName");
					vars.value = "";
					this.changeConditionVisibility(event,"close");
				}
			}
		}

		if(type === "edit") {
			nodeTitle.value = event.attributes.title;
			document.getElementById("variableSuperClass").style.display = "block";
			let options = document.getElementById("skipChoice");
			for (let i = (options.options.length)-1; i >= 0; i--) { // This clears options in case there is a change in the tree
				options.options[i] = null;
			}
			let option = document.createElement("option");

			// for skip part on main node
			option.text = "None";
			options.add(option);
			var selected = -1;
			for(let i in tempArr) {
				option = document.createElement("option");
				if(tempArr[i].title.length > 20) {
					let str = tempArr[i].page_num + ": " + tempArr[i].title;
					option.text = str.substring(0,20) + "...";
				}
				else option.text = tempArr[i].page_num + ": " + tempArr[i].title;
				option.value = tempArr[i].page_num;
				options.add(option);
				if(tempArr[i].page_num === event.attributes.skipto) {
					selected = i;
				}
			}

			selected = parseInt(selected)+1;
			options.selectedIndex = selected;
			nodeContent = document.getElementById("nodeContent");
			nodeContent.value = event.name;

			if(event.attributes.variables === undefined)	{
				vars.value = "";
				this.changeConditionVisibility(event,"close");
			}
			else {
				vars.value = event.attributes.variables;
				this.changeConditionVisibility(event,"temp");
				if(event.attributes.variableConditions !== undefined) {
					for(let counter = 0; counter < event.attributes.variableConditions.length; counter++)
						this.addCondition(event);
					var toRestore = document.getElementsByClassName("choiceConditions");
					for(let counter = 0; counter < event.attributes.variableConditions.length; counter++) {
						toRestore[counter].children[1].value = event.attributes.variableConditions[counter][0];
						toRestore[counter].children[2].value = event.attributes.variableConditions[counter][1];
						if(event.attributes.variableConditions[counter][2] === "Hide")
							toRestore[counter].children[3].checked = true;
						else
							toRestore[counter].children[3].checked = false;
					}
				}
			}
			console.log(vars);
		}

		if(type === "deleteChildren") {
			var contentCpy = content.innerHTML;
			content.innerHTML = ("This will delete the node's children. Are you sure?")
		}

		if(type === "view") {
			let title = event.attributes.title;
			if (title.length > 20) {
				title = event.name.substring(0,20) + "...";
			}
			let newHTML = "Title: " + title + "<br/>Name: " + event.name + "<br/>ID: " + event.id + "<br/>Previous page: ";
			let addStr = "";
			if(event.attributes.prev_page !== 0) {
				addStr = this.findNode(this.treeRef._data, event.attributes.prev_page);
				newHTML += addStr.id + ". " + addStr.name + "<br/>";
			}
			else {
				newHTML += "None<br/>";
			}
			if(event.attributes.skipto === -1)	newHTML += "Skips to: N/A<br/><fieldset><legend>Children</legend>";
			else {
				addStr = this.findNode(this.treeRef._data, event.attributes.skipto);
				if(addStr === undefined)	newHTML += "Skips to: N/A<br/><fieldset><legend>Children</legend>";
				else	newHTML += "Skips to: " + addStr.id + ". " + addStr.name + "<br/><fieldset><legend>Children</legend>";
			}
			if(event.children !== undefined) {
				for (let i in event.children)
					newHTML += event.children[i].id + ": " + event.children[i].name + "<br/>";
			}
			else	newHTML += "None<br/>";
			newHTML += "</fieldset><fieldset><legend>Variables</legend>"
			if(event.attributes.variables !== undefined) {
				for (let i in event.attributes.variables)
					newHTML += event.attributes.variables[i] + "<br/>";
			}
			else	newHTML += "None<br/>";
			newHTML += "</fieldset><fieldset><legend>Variable Conditions</legend>"
			if(event.attributes.variableConditions !== undefined) {
				for (let i in event.attributes.variableConditions) {
					let hideText = "";
					if(event.attributes.variableConditions[i][2] === "Hide" && event.attributes.variableConditions[i][1] !== "None")	hideText = " and hide this option."
					else if(event.attributes.variableConditions[i][2] === "Hide" && event.attributes.variableConditions[i][1] === "None")	hideText = ", hide this option."
					if(event.attributes.variableConditions[i][1] !== "None")	newHTML += "if " + event.attributes.variableConditions[i][0] + ", skip to node " + event.attributes.variableConditions[i][1] + hideText + "<br/>";
					else if(event.attributes.variableConditions[i][1] === "None")	newHTML += "if " + event.attributes.variableConditions[i][0] + hideText + "<br/>";
				}
			}
			else	newHTML += "None<br/>";
			newHTML += "</fieldset>"
			content.innerHTML = newHTML;
		}

		confirm.onclick = function() {
			if(type === "add" || type === "edit") {
				if(nodeTitle.value === "") {
					alert("You must add a title for this item!");
					return;
				}
			}
			if (type === "add") {
				let skipTo = document.getElementById("skipChoice").value;
				if(skipTo === "None")	skipTo = -1;
				let variableArrCheck = undefined;
				let variableConditionsArrCheck = undefined;
				if(vars.value !== "") {
					vars.value = vars.value.replace(/ /g, "");
					let variableArray = vars.value.split(/\s*,\s*/); // regex for comma with space, or just comma
					variableArrCheck = variableArray;
					let conditionArr = document.getElementsByClassName("choiceConditions");
					variableConditionsArrCheck = [];
					for(let i = 0; i < conditionArr.length-1; i++) {
						let hide = "No";
						if(conditionArr[i].children[3].checked) {
							hide = "Hide";
						}
						console.log(conditionArr[i].children[2].value);
						variableConditionsArrCheck.push([conditionArr[i].children[1].value, conditionArr[i].children[2].value, hide]);
					}
				}

				if(nodeContent.value === "") {
					if(window.confirm("Your input is an empty string. Are you sure?")) {
						treeRef.addNode(event, {
							name: nodeContent.value,
							attributes: {
								"title": nodeTitle.value,
								"decision": "",
								"prev_page": "",
								"skipto": parseInt(skipTo),
								"variables": variableArrCheck,
								"variableConditions": variableConditionsArrCheck
							},
							children: []
						})
					}
				}
				else {
					treeRef.addNode(event, {
						name: nodeContent.value,
						attributes: {
							"title": nodeTitle.value,
							"decision": "",
							"prev_page": "",
							"skipto": parseInt(skipTo),
							"variables": variableArrCheck,
							"variableConditions": variableConditionsArrCheck
						},
						children: []
					})
					nodeContent.value = "";
					nodeTitle.value = "";
					modal.style.display = "none";
				}
			}
			else if(type === "edit") {
				let skipCheck = false;
				let skipTo = document.getElementById("skipChoice").value;
				if(skipTo === "None") {
					skipTo = -1;
					skipCheck = true;
				}
				else {
					if(event.hasOwnProperty("children")) { // if they edited the skip option and added a skip for that node
						alert("You cannot add a skip for nodes with children.");
						skipCheck = false;
					}
					else
						skipCheck = true;
				}
      			if(skipCheck === true && window.confirm("Your input is: " + nodeContent.value + " \nAre you sure you want to change to this statement?")) {
      				event.name = nodeContent.value;
      				event.attributes.skipto = parseInt(skipTo);
      				event.attributes.title = nodeTitle.value;

					if(vars.value !== "") {
						vars.value = vars.value.replace(/ /g, "");
						let variableArray = vars.value.split(/\s*,\s*/); // regex for comma with space, or just comma
						console.log(variableArray);
						event.attributes.variables = variableArray;
						let conditionArr = document.getElementsByClassName("choiceConditions");
						console.log(conditionArr);
						event.attributes.variableConditions = [];
						for(let i = 0; i < conditionArr.length-1; i++) {
							let hide = "No";
							if(conditionArr[i].children[3].checked) {
								hide = "Hide";
							}
							event.attributes.variableConditions.push([conditionArr[i].children[1].value, conditionArr[i].children[2].value, hide]);
						}
					}
					else	event.attributes.variables = undefined;
          		}
				treeRef.updateNodeText(event);

				nodeContent.value = "";
				nodeTitle.value = "";
				modal.style.display = "none";
			}
			else if(type === "delete") {
				if(event.parent !== undefined) {
	      	  		treeRef.removeNode(event);
	      	  	}
	      	  	else {
	      	  		alert("You can't delete the root node!");
	      	  	}
	      	  	modal.style.display = "none";
			}
			else if(type === "deleteChildren") {
				treeRef.removeChildren(event);
	      	  	modal.style.display = "none";
	      	  	console.log(contentCpy);
	      	  	content.innerHTML = contentCpy;
			}
			removeCondition(event);
		}

		cancel.onclick = function() { // When the user clicks on <span> (x), close the modal
		  removeCondition(event);
		  modal.style.display = "none";
		  if(type === "deleteChildren") {
		  	content.innerHTML = contentCpy;
		  }
		  else if(type === "add" || type === "edit") {
		  	nodeContent.value = "";
		  	nodeTitle.value = "";
		  }
		}

		span.onclick = function() {
		  removeCondition(event);
		  modal.style.display = "none";
		  if(type === "deleteChildren") {
		  	content.innerHTML = contentCpy;
		  }
		  else if(type === "add" || type === "edit") {
		  	nodeContent.value = "";
		  	nodeTitle.value = "";
		  }
		}

		window.onclick = function(event) { // When the user clicks anywhere outside of the modal, close it
		  if (event.target === modal) {
		  	removeCondition(event);
		    modal.style.display = "none";
		    if(type === "deleteChildren") {
		    	content.innerHTML = contentCpy;
		    }
		    else if(type === "add" || type === "edit") {
		    	nodeContent.value = "";
		    	nodeTitle.value = "";
			}
		  }
		}

		function removeCondition(e) { // this is for deleting conditions upon modal close
			var conditionLink = document.getElementById("divOfConditions");
			console.log(conditionLink.children);
			while(conditionLink.children.length > 1) {
				conditionLink.removeChild(conditionLink.firstChild);
			}

			// Add-on: reset nodeTitle.textContent too
			nodeTitle.textContent = "";

			// Add-on: reset varInherit to ""
			inherit.textContent = "";
		}

		document.addEventListener("keydown", function(e) {
			if(e.key === "Escape") {
				cancel.click();
			}
		})
	}

	addCondition(e) {
		var conditionLink = document.getElementsByClassName("addConditionLink");
		var conditionSpan = document.getElementsByClassName("choiceConditions");
		var temp1 = conditionLink[conditionLink.length-1].outerHTML;
		var temp2 = conditionSpan[conditionSpan.length-1].outerHTML;

		// This backup array is to store the already made conditions before adding another condition, which for some reason gets reset everytime  a new condition is added and there are already input values
		let backupArr = [];
		for(let i = 0; i < conditionSpan.length-1; i++)
			backupArr.push([conditionSpan[i].children[1].value, conditionSpan[i].children[2].value, conditionSpan[i].children[3].checked])

		// This sets the link to hidden, and makes input fields visible
		for(var i = 0; i < conditionSpan.length; i++)
			conditionSpan[i].style.display = "block";
		conditionLink[conditionLink.length-1].style.display = "none";

		var newDiv = document.createElement("div");
		newDiv.className = "row";
		newDiv.innerHTML = temp1 + temp2;
		var temp = document.getElementById("divOfConditions");
		temp.innerHTML += newDiv.outerHTML;

		// We add event listeners here since we can't preserve listeners with innerHTML.
		var addListenerParent = document.getElementsByClassName("row");
		addListenerParent[addListenerParent.length-1].firstChild.onclick = (event) => this.addCondition(event);

		// Add event listeners and ids to the delete items as well
		var deleteBtnArray = document.getElementsByClassName("closeBtn");
		for(let i = 0; i < deleteBtnArray.length-1; i++) {
			let idStr = "close" + (i+1).toString();
			deleteBtnArray[i].id = idStr;
			deleteBtnArray[i].onclick = () => this.deleteCondition(idStr);
		}

		// Create options
		let optionsSkip = document.getElementsByClassName("skipChoice2");
		let tempArr = this.convertTreeToList(this.treeRef._data);
		
		for(let i = 0; i < optionsSkip.length-1; i++) {
			console.log("Current value is: " + optionsSkip[i].value);
			for (let n = (optionsSkip[i].options.length)-1; n >= 0; n--) { // This clears options in case there is a change in the tree
				optionsSkip[i].options[n] = null;
			}

			let optionValue = document.createElement("option"); 
			optionValue.text = "None";
			optionsSkip[i].add(optionValue);
			for(let j in tempArr) {
				optionValue = document.createElement("option");
				if(tempArr[j].content.length > 20) {
					var str = tempArr[j].page_num + ": " + tempArr[j].title;
					optionValue.text = str.substring(0,20) + "...";
				}
				else optionValue.text = tempArr[j].page_num + ": " + tempArr[j].title;
				optionValue.value = tempArr[j].page_num;
				optionsSkip[i].add(optionValue);
			}
		}

		// This exists since for some reason the conditions keep getting deleted every after a new condition was added, thus this block of code restores the values
		for(let i = 0; i < backupArr.length; i++) {
			conditionSpan[i].children[1].value = backupArr[i][0];
			conditionSpan[i].children[2].value = backupArr[i][1];
			conditionSpan[i].children[3].checked = backupArr[i][2];
		}
	}

	exportGame() {
		var entry = this.treeRef._data;
		var pagesFormat = this.convertTreeToList(entry);
		console.log(pagesFormat);
		axios.post(SERVER + '/game/export/' + this.state.name, {
			id: this.state.id,
			name: this.state.name,
			alias: this.state.alias,
			pages: pagesFormat,
		})
			.then(res => {
				console.log(res.data);
				alert("Export complete.");
			})
			.catch((e) => {
				console.log("Failed to export game.")
			});
	}

	deleteCondition(event) { // this is for deleting conditions while modal is still open, basically user initiated deletion
		document.getElementById(event).parentNode.parentNode.remove();
	}

	changeConditionVisibility(event, force) {
		let array = document.getElementsByClassName("addConditionLink");
		if(document.getElementById("varName").value !== "") {
			for(let i = 0; i < array.length; i++)
				array[i].style.display = "block";
		}
		else if(document.getElementById("varName").value === "" || force === "close") {
			for(let i = 0; i < array.length; i++)
				array[i].style.display = "none";
		}
	}

	downloadGame(event) {
		var entry = this.treeRef._data;
		var pagesFormat = this.convertTreeToList(entry);
		console.log(pagesFormat);
		console.log(this.state);
		axios.get(SERVER + '/game/download/' + this.state.name, {
			id: this.state.id,
			name: this.state.name,
			alias: this.state.alias,
			pages: pagesFormat,
		})
			.then(res => {
				// create an element that downloads the zip file sent back from the backend
				// although as of this moment, it only fetches the file created in the server instead of parssing the data sent back and turning it to a downloadable file. It turns into a zip but it's corrupted
				
				const element = document.createElement("a");
				// const file = new Blob([res.data], {type: 'application/octet-stream'});
				element.href = res.config.url;
				
				// element.href = URL.createObjectURL(file); // Idk why it won't work yet
				element.download = this.state.alias + ".zip";
				document.body.appendChild(element);
				element.click();
			})
			.catch((e) => {
				console.log("Failed to export game.")
			});
	}

	updateName() {
		let newName = document.getElementById("gameName").value;
		this.setState({
			name: newName
		});
	}

	render() {
		const {loading, name, data} = this.state;

		if (loading) {
			return (
				<div>
					<h2>Page is loading...</h2>
					<div className="loader"></div>
				</div>
			);
		}
		return (
			<div>
				<div style={{"margin": "auto", "padding": "10px", "width": "50%", "textAlign": "center"}}>
					<span>Game:</span><br />
					<input className="input-styled" style={{"height": "50px", "fontSize": "30px", "textAlign": "center"}} id="gameName" type="text" value={name} onChange={this.updateName} />
				</div>
				<div id="treeWrapper" style={{width: '100em', height: '40em', border: '1px solid red', "margin": "auto"}}>
					<TreeEditor
						treeData = { data }
						treeConfig = { this.treeConfig }
						onRef = { ref => (this.treeRef=ref) }
						addElementModel={this.addElementModel}
						filterTextName={this.filterTextName}
						contextMenuOpen={this.contextMenuOpen}
						contextMenuClose={this.contextMenuClose}
						selectImageLink={this.selectImageLink}
						getContextMenu={this.getContextMenu}
						treeRenderedCallback={this.treeRenderedCallback}
					/>
					<div id="myModal" className="modal">
						<div className="modal-content">
							<span className="close">&times;</span>
							<div id="contentPlaceholder">
								<p>Title: <input id="nodeTitle" type="text" /></p>
								<p>Node Content:<br />
									<textarea
										id="nodeContent"
										style={{ minHeight: 100, width: "100%", outline: "solid 1px #000" }}
									/>
								</p>
								<p>
									Skip to:&nbsp;
										<select id="skipChoice"></select>
								</p>
								<div id="variableSuperClass"><hr />
									<div className="variables">Add variables:<span id="varInherit"></span><br />
										<input type="text" id="varName" size="15" onInput={(event) => this.changeConditionVisibility(event, "temp")} placeholder="a=1,b=2,c=3,x=input" />&emsp;
										<div id="divOfConditions" style={{float:"right", paddingRight:"20px"}}>
											<div className="row">
												<a href="/#" className="addConditionLink" style={{display:"none"}} onClick={(event) => this.addCondition(event)}>Add condition +</a>
												<span className="choiceConditions" style={{display:"none"}}>
													<a href="/#" className="closeBtn">&times;</a>
													if <input type="text" size="8" placeholder="a=100" />&emsp;
													Skip to:&nbsp;
														<select className="skipChoice2"></select>&nbsp;
													<input type="checkbox" value="hideNode" /> Hide choice
												</span>
											</div>
										</div>
									</div>
								</div>
							</div>
							<div className="modal-footer">
								<button id="confirmBtn">Confirm</button>
								<button id="cancelBtn">Cancel</button>
							</div>

						</div>
					</div>
					<div id="modalDelete" className="modal">
						<div className="modal-content">
							<span className="close">&times;</span>
							<div id="deletecontentPlaceholder">
								This will delete the node and all of its children. Are you sure?
							</div>
							<div className="modal-footer">
								<button id="confirmBtnDelete">Confirm</button>
								<button id="cancelBtnDelete">Cancel</button>
							</div>

						</div>
					</div>
					<div id="modalView" className="modal">
						<div className="modal-content">
							<span className="close">&times;</span>
							<div id="nodeInformation">
								Insert node info here
							</div>
							<div className="modal-footer">
								<button id="cancelBtnView">Cancel</button>
							</div>
						</div>
					</div>
					<div style={{"margin": "auto", "width": "50%", "textAlign": "center"}}>
						<button onClick={(event) => this.saveData(event)}>Save current tree</button>
						<button onClick={(event) => this.treeRefView(event)}>TreeRef</button>
						<button onClick={(event) => this.printData(event)}>Print</button>
						<button onClick={(event) => this.exportGame(event)}>Export game</button>

						{/*Change line below to Generate embed link later on*/}
						{/*<button onClick={(event) => this.downloadGame(event)}>Download game</button>*/}
					</div>
				</div>
			</div>
		);
	}
}

export default GameInterface;