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
		this.embedGameContainer = this.embedGameContainer.bind(this);
		this.clipboardCopy = this.clipboardCopy.bind(this);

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
				this.setState({
					id: result[1].id,
					name: result[1].name,
					alias: result[1].alias,
					pages: result[0],
					variables: result[2],
					variableConditions: result[3],
				});
				// console.log(this.state);
				// console.log(this.state.pages);
				this.state.pages.sort(this.compare);
				this.formatData();
			})
			.catch((e) => {
				// console.log("Error");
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
		if (currentnode.children || currentnode._children) {
			(currentnode.children || currentnode._children).forEach(c => {
				if (!result) result = this.findNode(c, id)
			})
		}
		return result;
	}

	resetModified(currentnode) {
		currentnode.attributes.modified = 0;
		currentnode.attributes.modifiedConditions = 0;
		// let toReset = this.findNode(this.treeRef._data, currentnode.id);
		// toReset.attributes.modified = 0;

		if (currentnode.children || currentnode._children) {
			(currentnode.children || currentnode._children).forEach(c => {
				this.resetModified(c)
			})
		}
	}

	async updateSkipID(currentnode) {
		if(currentnode.attributes.skipto !== -1 && currentnode.attributes.modified === 0) {
			var newSkip = this.findNode(this.treeRef._data, currentnode.attributes.skipto);
			if(newSkip === undefined) {
				alert("This item's skip value has been deleted. Skip value reset.")
				currentnode.attributes.skipto = -1;
			}
			else	currentnode.attributes.skipto = newSkip.id;
			currentnode.attributes.modified = 1;
		}
		if (currentnode.children || currentnode._children) {
			(currentnode.children || currentnode._children).forEach(c => {
				this.updateSkipID(c)
			})
		}
	}

	async updateSkipIDCondition(currentnode) {
		if(currentnode.attributes.variableConditions !== undefined) {
			if(currentnode.attributes.variableConditions.length > 0 && currentnode.attributes.modifiedConditions === 0) {
				for(let i = 0; i < currentnode.attributes.variableConditions.length; i++) {
					if(currentnode.attributes.variableConditions[i][1] === "None") {
						currentnode.attributes.variableConditions[i][1] = "None";
						continue;
					}
					let newSkipCond = this.findNode(this.treeRef._data, parseInt(currentnode.attributes.variableConditions[i][1]));
					if(newSkipCond === undefined) {
						alert("This item's skip conditions encountered an error.")
						currentnode.attributes.variableConditions[i][1] = "";
					}
					else	currentnode.attributes.variableConditions[i][1] = newSkipCond.id;
					currentnode.attributes.modifiedConditions = 1;
				}
			}
		}
		if (currentnode.children || currentnode._children) {
			(currentnode.children || currentnode._children).forEach(c => {
				this.updateSkipIDCondition(c)
			})
		}
	}

	updateID(currentnode) {
		currentnode.attributes.id = currentnode.id;
		if(currentnode.hasOwnProperty("parent"))
			currentnode.attributes.prev_page = currentnode.parent.id;
		if (currentnode.children || currentnode._children) {
			(currentnode.children || currentnode._children).forEach(c => {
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
					"nodeSound": "",
					modified: 0,
					modifiedConditions: 0,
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
			scheme.attributes.nodeSound = this.state.pages[key].nodeSound;
			arrsort.push(scheme);
		}
		var count = 1;
		tree = this.findParent(arrsort, count);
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
		// console.log(this.state.data);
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
	        var entry = {
				game_id: this.state.id,
				title: "",
				content: node.name,
				decision: "",
				page_num: node.id,
				prev_page: 0,
				depth: node.depth,
				skipto: -1,
				variables: [],
				variableConditions: [],
				nodeSound: "",
			}
			if (node.attributes.title !== undefined)
				entry.title = node.attributes.title;
			if (node.attributes.decision !== undefined)
				entry.decision = node.attributes.decision;
			if (node.parent !== undefined) { // Not the root node
				entry.prev_page = node.parent.id;
				if ((node.parent.children || node.parent._children).length > 1)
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
	        if (node.attributes.nodeSound !== undefined || node.attributes.nodeSound !== "")
				entry.nodeSound = node.attributes.nodeSound;
	        array.push(entry);
	        const children = node.children || node._children || [];
	        for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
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
		pagesFormat = this.convertTreeToList(entry);
		axios.post(SERVER + '/game/save/' + this.state.name, {
			id: this.state.id,
			name: this.state.name,
			alias: this.state.alias,
			pages: pagesFormat,
		})
			.then(res => {
				// console.log(res.data);
				alert("Success");
			})
			.catch(() => {
				alert("Could not save the game.");
			});
	}

	treeRefView(e) {
		// this.treeRef._data = this.state.data;
		// this.treeRef.update(e);
		// console.log("Data reset");
		// console.log(this.treeRef);
	}

	click(event) {
		this.setState({ data: event });
	}

	updateTree(event) {		
		// console.log("1");
	}

	printData(event) {
		// console.log("1");
		// console.log(this.state);
		// console.log(this.treeRef._data);
	}

	addElementModel = (d) => {
	  // console.log('addElementModel');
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
	  // console.log('contextMenuOpen');
	  //will be fired when context menu opened
	  this.updateSkipID(this.treeRef._data)
	  this.updateSkipIDCondition(this.treeRef._data);
	  this.updateID(this.treeRef._data);
	  this.resetModified(this.treeRef._data);
	}

	contextMenuClose = (d) => {
	  // console.log('contextMenuClose');
	  //will be fired when context menu closed
	}

	selectImageLink = (d) => {
	  //will be fired once for each element to decide the icon for that element
	  // return "http://mojedelo.webfactional.com/img/ikone/mdikona4.png"
	  // return "../Assets/InitLogo_LetterOnly.png";
	  return "https://i.imgur.com/u5pJGKg.png";
	}

	getContextMenu = (e) => {
	  //will be fired on each element for attaching a context menu
	  return [{
	          title: 'View item details',
	          action: () => {
	          	// console.log(e);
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
	          title: 'Transfer node',
	          action: () => {
	          	// this.updateSkipID(this.treeRef._data);
	          	// this.updateSkipIDCondition(this.treeRef._data);
	          	// this.updateID(this.treeRef._data);
	          	if(e.id === 1) {
					alert("Invalid option! Can't transfer root node!");
				}
				else if(e.parent.id === 1 && e.parent.children.length === 1){
					alert("Invalid option! There can't be two root nodes");
				}
				else{
					this.openModal("transfer", e, this);
				}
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
	  // console.log('treeRenderedCallback');
	  this.treeRef.expandAllElements(this.treeRef._data);
	  if(this.treeRef._data.name === "Edit this content")
	  	this.openModal("new", "event", this.treeRef);
	  //will be fired when tree finish render
	}

	embedGameContainer(e) {
		let link = document.getElementById("embedLinkText");
		let iframeLink = document.getElementById("embedLinkTextIframe");
		let currentURL = window.location.href;
		if(currentURL[currentURL.length-1] === "#")
			currentURL = currentURL.substring(0, currentURL.length-1);
		currentURL += this.state.alias;

		link.value = currentURL;
		iframeLink.value = "<iframe src=\"" + currentURL + "/\" frameborder=\"0\" style=\"display:block;border:none;height:auto;width:100%;\" name=\"textSimEngineEmbed\" allowfullscreen></iframe>";
		this.openModal("generateEmbed", e, this.treeRef);
	}

	clipboardCopy(event) {
		let copyText = document.getElementById(String(event));
		copyText.select();

		document.execCommand("copy"); /* Copy the text inside the text field */
		document.getElementById("copySuccess").innerHTML = "Successfully copied!";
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
			nodeContent = document.getElementById("viewNodeContent");
			nodeTitle = document.getElementById("viewNodeTitle");
			var skipChoice = document.getElementById("viewSkipChoice");
			var variableContainer = document.getElementById("viewVarName");
			var viewConditions = document.getElementById("viewRow");

			cancel = document.getElementById("viewCancelBtn");
			span = document.getElementsByClassName("close")[2];
		}
		if(type === "generateEmbed") {
			modal = document.getElementById("modalEmbed");
			span = document.getElementsByClassName("close")[3];
			confirm = document.getElementById("generateBtnEmbed");
			cancel = document.getElementById("closeBtnEmbed");
		}
		if(type === "new") {
			modal = document.getElementById("modalNew");
			span = document.getElementsByClassName("close")[4];
			confirm = document.getElementById("confirmBtnNew");
			cancel = document.getElementById("cancelBtnNew");
		}
		if(type === "transfer") {
			modal = document.getElementById("modalTransfer");
			span = document.getElementsByClassName("close")[5];
			confirm = document.getElementById("confirmBtnTransfer");
			cancel = document.getElementById("cancelBtnTransfer");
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
					if(tempArr[i].title.length > 50) {
						let str = tempArr[i].page_num + ": " + tempArr[i].title;
						option.text = str.substring(0,50) + "...";
					}
					options.add(option);
				}

				// if parent has variables
				if(event.attributes.variables !== undefined) {
					inherit.textContent = " (Parent node's variables have been inherited)";
					vars.value = event.attributes.variables;
					vars.value = vars.value.replace(/input/g, "");
					vars.value = vars.value.replace(/[“”]/g, "\"");
					vars.value = vars.value.replace(/="[^"]+"/g, "")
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
				if(tempArr[i].title.length > 50) {
					let str = tempArr[i].page_num + ": " + tempArr[i].title;
					option.text = str.substring(0,50) + "...";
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

			let nodeSound = document.getElementById("nodeSound");
			if(event.attributes.nodeSound !== "") {
				nodeSound.value = event.attributes.nodeSound;
			}
			else {
				nodeSound.value = "";
			}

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
		}

		if(type === "deleteChildren") {
			var contentCpy = content.innerHTML;
			content.innerHTML = ("This will delete the node's children. Are you sure?")
		}

		if(type === "view") {
			nodeTitle.innerHTML = event.attributes.title;
			nodeContent.value = event.name;
			if(event.attributes.skipto === -1) {
				skipChoice.innerHTML = "None";
			}
			else {
				let nodeFound = this.findNode(this.treeRef._data, event.attributes.skipto);
				skipChoice.innerHTML = nodeFound.attributes.title;
			}
			let nodeSound = document.getElementById("viewNodeSound");
			// console.log(event)
			if(event.attributes.nodeSound !== undefined || event.attributes.nodeSound !== null || event.attributes.nodeSound !== "") {
				nodeSound.innerHTML = event.attributes.nodeSound;
			}
			else {
				nodeSound.innerHTML = "None";
			}
			if(event.attributes.variables === undefined) {
				variableContainer.innerHTML = "None";
			}
			else {
				variableContainer.innerHTML = event.attributes.variables;
			}
			if(event.attributes.variableConditions !== undefined) {
				var conditionStr = "";
				for(let conditionCounter = 0; conditionCounter < event.attributes.variableConditions.length; conditionCounter++) {
					let hideText = "";
					if(event.attributes.variableConditions[conditionCounter][2] === "Hide" && event.attributes.variableConditions[conditionCounter][1] !== "None")	hideText = " and hide this option."
					else if(event.attributes.variableConditions[conditionCounter][2] === "Hide" && event.attributes.variableConditions[conditionCounter][1] === "None")	hideText = ", hide this option."
					if(event.attributes.variableConditions[conditionCounter][1] !== "None")	conditionStr += "if " + event.attributes.variableConditions[conditionCounter][0] + ", skip to node " + event.attributes.variableConditions[conditionCounter][1] + hideText + "<br/>";
					else if(event.attributes.variableConditions[conditionCounter][1] === "None")	conditionStr += "if " + event.attributes.variableConditions[conditionCounter][0] + hideText + "<br/>";
				}
				viewConditions.innerHTML = conditionStr;
			}
			else {
				viewConditions.innerHTML = "None";
			}
		}

		if(type === "transfer") {
			let optionsTransfer = document.getElementById("skipChoiceTransfer");
			for (let i = (optionsTransfer.options.length)-1; i >= 0; i--) { // This clears options in case there is a change in the tree
				optionsTransfer.options[i] = null;
			}
			let option = document.createElement("option");

			selected = -1;
			for(let i in tempArr) {
				option = document.createElement("option");
				if(tempArr[i].title.length > 50) {
					let str = tempArr[i].page_num + ": " + tempArr[i].title;
					option.text = str.substring(0,50) + "...";
				}
				else option.text = tempArr[i].page_num + ": " + tempArr[i].title;
				option.value = tempArr[i].page_num;
				optionsTransfer.add(option);
				if(tempArr[i].page_num === event.parent.id) {
					selected = i;
				}
			}

			selected = parseInt(selected);
			optionsTransfer.selectedIndex = selected;
		}

		confirm.onclick = function() {
			let thisCopy = treeRef;
			let optionsTransfer = document.getElementById("skipChoiceTransfer");
			if(type === "transfer") {
				let parent = event.parent;
				let newEntry = optionsTransfer.value;
				let newParent = thisCopy.findNode(thisCopy.treeRef._data, parseInt(newEntry));

				// console.log(event);
				if(newParent.children === undefined || newParent.children.length === 0)
					newParent.children = [event];
				else
					newParent.children.push(event);

				for(let i = 0; i < parent.children.length; i++) {
					if(parent.children[i].id === event.id) {
						parent.children.splice(i, 1);
						break;
					}
				}

				event.parent = newParent;
				thisCopy.treeRef.update(event);
				modal.style.display = "none";
			}
			if(type === "generateEmbed") {
				document.getElementById("embedGameLink").click();
			}
			if(type === "new") {
				document.getElementById("helpPage").click();
				modal.style.display = "none";
			}
			if(type === "add" || type === "edit") {
				if(nodeTitle.value === "") {
					document.getElementById("nodeTitleAlert").innerHTML = "You must add a title for this item!";
					return;
				}
			}
			if (type === "add") {
				let nodeSound = document.getElementById("nodeSound").value;
				if(nodeSound === undefined || nodeSound === null || nodeSound === "")	nodeSound = "";
				let skipTo = document.getElementById("skipChoice").value;
				if(skipTo === "None")	skipTo = -1;
				let variableArrCheck = undefined;
				let variableConditionsArrCheck = undefined;
				if(vars.value !== "") {
					vars.value = vars.value.replace(/[“”]/g, "\"");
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
								"variableConditions": variableConditionsArrCheck,
								nodeSound: nodeSound
							},
							children: []
						})
					}
					nodeContent.value = "";
					nodeTitle.value = "";
					modal.style.display = "none";
					document.getElementById("nodeTitleAlert").innerHTML = "";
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
							"variableConditions": variableConditionsArrCheck,
							nodeSound: nodeSound
						},
						children: []
					})
					nodeContent.value = "";
					nodeTitle.value = "";
					modal.style.display = "none";
					document.getElementById("nodeTitleAlert").innerHTML = "";
				}
			}
			else if(type === "edit") {
				let nodeSound = document.getElementById("nodeSound").value;
				if(nodeSound === undefined || nodeSound === null || nodeSound === "")	nodeSound = "";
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
      				event.attributes.nodeSound = nodeSound;

					if(vars.value !== "") {
						vars.value = vars.value.replace(/ /g, "");
						let variableArray = vars.value.split(/\s*,\s*/); // regex for comma with space, or just comma
						event.attributes.variables = variableArray;
						let conditionArr = document.getElementsByClassName("choiceConditions");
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
				document.getElementById("nodeTitleAlert").innerHTML = "";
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
		  	document.getElementById("nodeTitleAlert").innerHTML = "";
		  }
		  else if(type === "generateEmbed") {
		  	document.getElementById("copySuccess").innerHTML = "";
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
		  	document.getElementById("nodeTitleAlert").innerHTML = "";
		  }
		  else if(type === "generateEmbed") {
		  	document.getElementById("copySuccess").innerHTML = "";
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
		    	document.getElementById("nodeTitleAlert").innerHTML = "";
			}
			else if(type === "generateEmbed") {
				document.getElementById("copySuccess").innerHTML = "";
			}
		  }
		}

		function removeCondition(e) { // this is for deleting conditions upon modal close
			var conditionLink = document.getElementById("divOfConditions");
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
			for (let n = (optionsSkip[i].options.length)-1; n >= 0; n--) { // This clears options in case there is a change in the tree
				optionsSkip[i].options[n] = null;
			}

			let optionValue = document.createElement("option"); 
			optionValue.text = "None";
			optionsSkip[i].add(optionValue);
			for(let j in tempArr) {
				optionValue = document.createElement("option");
				if(tempArr[j].content.length > 50) {
					var str = tempArr[j].page_num + ": " + tempArr[j].title;
					optionValue.text = str.substring(0,50) + "...";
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
		// console.log(pagesFormat);
		axios.post(SERVER + '/game/export/' + this.state.name, {
			id: this.state.id,
			name: this.state.name,
			alias: this.state.alias,
			pages: pagesFormat,
		})
			.then(res => {
				alert("Export complete.");
			})
			.catch((e) => {
				// console.log("Failed")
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
				// console.log("Failed")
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
			<div className="generalFade">
				<div style={{"margin": "auto", "padding": "10px", "width": "50%", "textAlign": "center"}}>
					<span>Game:</span><br />
					<input className="input-styled" style={{"height": "50px", "fontSize": "30px", "textAlign": "center"}} id="gameName" type="text" value={name} onChange={this.updateName} />
				</div>
				<div id="treeWrapper" style={{width: '100%', height: '70vh', border: '1px solid red', "margin": "auto"}}>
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
							<span className="close">&times;</span><br />
							<div id="contentPlaceholder">
								<label className="inp">
									<input id="nodeTitle" type="text" placeholder="&nbsp;" style={{color: 'var(--text)'}} />
									<span class="label">Title</span>
									<span class="focus-bg"></span>
									<span id="nodeTitleAlert" style={{color: 'var(--error-text)'}}></span>
								</label>
								<p>Node Content:<br />
									<textarea
										id="nodeContent"
										className="input-styled"
										style={{ minHeight: 100, width: "100%", "overflow-y": "scroll"}}
									/>
								</p>
								<p>
									Skip to:
									<div class="select">
										<select id="skipChoice" class="select-text">
										</select>
										<span class="select-highlight"></span>
										<span class="select-bar"></span>
									</div>
								</p>
								Add sound: <input className="input-styled" size="30" id="nodeSound" type="text" placeholder="https://your-link-here.mp3" />
								<div id="variableSuperClass"><hr />
									<div className="variables">Add variables:<span id="varInherit" style={{color: 'var(--error-text)'}}></span><br />
										<label className="inp">
											<input id="varName" type="text" style={{color: 'var(--text)'}} onInput={(event) => this.changeConditionVisibility(event, "temp")} placeholder="&nbsp;" />
											<span class="label">Variable(s)<span style={{"fontSize": "10px"}}>(Ex: a=1,b=2,c=3,x=input)</span></span>
											<span class="focus-bg"></span>
										</label>
										<div id="divOfConditions" style={{float:"right", paddingRight:"20px"}}>
											<div className="row">
												<a href="/#" className="addConditionLink" style={{display:"none"}} onClick={(event) => this.addCondition(event)}>Add condition +</a>
												<span className="choiceConditions" style={{display:"none"}}>
													<a href="/#" className="closeBtn" style={{"fontWeight": "bold"}}>&times;</a>&ensp;
													if <input type="text" size="8" placeholder="a=100" className="input-styled" />&emsp;
													Skip to:&nbsp;
														<select class="select-text skipChoice2" style={{"width": "100px"}}></select>
													<input type="checkbox" value="hideNode" /> Hide choice
												</span>
											</div>
										</div>
									</div>
								</div>
							</div>
							<br />
							<div className="modal-footer">
								<button id="confirmBtn" className="btn btn-sm animated-button thar-one">Confirm</button>
								<button id="cancelBtn" className="btn btn-sm animated-button thar-one">Cancel</button>
							</div>
						</div>
					</div>
					<div id="modalDelete" className="modal">
						<div className="modal-content">
							<span className="close">&times;</span><br />
							<div id="deletecontentPlaceholder">
								This will delete the node and all of its children. Are you sure?
							</div>
							<br />
							<div className="modal-footer">
								<button id="confirmBtnDelete" className="btn btn-sm animated-button thar-one">Confirm</button>
								<button id="cancelBtnDelete" className="btn btn-sm animated-button thar-one">Cancel</button>
							</div>

						</div>
					</div>
					<div id="modalView" className="modal">
						<div className="modal-content">
							<span className="close">&times;</span><br />
							<div id="viewContentPlaceholder">
								<label className="inp">
									<h6>Title:</h6>
									<span id="viewNodeTitle"></span>
								</label>
								<p>Node Content:<br />
									<textarea
										id="viewNodeContent"
										className="input-styled"
										style={{ minHeight: 100, width: "100%", "overflow-y": "scroll"}}
										disabled
									/>
								</p>
								<p>
									Skip to:
									<span id="viewSkipChoice"></span><br />
									Current sound:
									<span id="viewNodeSound"></span>
								</p>
								<div id="viewVariableSuperClass"><hr />
									<div className="variables">Current variables:<br />
										<label className="inp">
											<span id="viewVarName"></span>
										</label>
										<div id="viewDivOfConditions" style={{float:"right", paddingRight:"20px"}}>
											Conditions:
											<div id="viewRow"></div>
										</div>
									</div>
								</div>
							</div>
							<br />
							<div className="modal-footer">
								<button id="viewCancelBtn" className="btn btn-sm animated-button thar-one">Cancel</button>
							</div>
						</div>
					</div>
					<div id="modalEmbed" className="modal">
						<div className="modal-content">
							<span className="close">&times;</span><br />
							<div id="embedcontentPlaceholder">
								<div>Embed link generated!</div>
								<label className="inp">
									Live view:
									<input id="embedLinkText" className="input-styled" style={{background: 'var(--canvas)', height: '40px', color: 'var(--text)'}} type="text" readonly="readonly" />
									<button id="embedLinkTextCpy" className="btn btn-sm animated-button thar-one" style={{color: 'var(--text)'}} onClick={(event) => this.clipboardCopy("embedLinkText")}>Copy to clipboard</button>
								</label>
								<div className="spaced"></div>
								<label className="inp">
									For website embedding:
									<input id="embedLinkTextIframe" className="input-styled" style={{background: 'var(--canvas)', height: '40px', color: 'var(--text)'}} type="text" readonly="readonly" />
									<button id="embedLinkTextIframeCpy" className="btn btn-sm animated-button thar-one" style={{color: 'var(--text)'}} onClick={(event) => this.clipboardCopy("embedLinkTextIframe")}>Copy to clipboard</button>
								</label>
							</div>
							<span id="copySuccess"></span>
							<br />
							<div className="modal-footer">
								<button id="generateBtnEmbed" className="btn btn-sm animated-button thar-one">Show live preview</button>
								<button id="closeBtnEmbed" className="btn btn-sm animated-button thar-one">Close</button>
							</div>
						</div>
					</div>
					<div id="modalNew" className="modal">
						<div className="modal-content">
							<span className="close">&times;</span><br />
							<div id="newContentPlaceholder" style={{"textAlign": "center"}}>
								<h6>You seem to be new around here. Do you want to view the help page?</h6>
							</div>
							<br />
							<div className="modal-footer">
								<button id="confirmBtnNew" className="btn btn-sm animated-button thar-one">Yes</button>
								<button id="cancelBtnNew" className="btn btn-sm animated-button thar-one">No</button>
							</div>

						</div>
					</div>
					<div id="modalTransfer" className="modal">
						<div className="modal-content">
							<span className="close">&times;</span><br />
							<div id="transferContentPlaceholder" style={{"textAlign": "center"}}>
								<h6>Tranfer this node to where?</h6>
								<div class="select">
									<select id="skipChoiceTransfer" class="select-text">
									</select>
									<span class="select-highlight"></span>
									<span class="select-bar"></span>
								</div>
							</div>
							<br />
							<div className="modal-footer">
								<button id="confirmBtnTransfer" className="btn btn-sm animated-button thar-one">Confirm</button>
								<button id="cancelBtnTransfer" className="btn btn-sm animated-button thar-one">Cancel</button>
							</div>

						</div>
					</div>
					<div style={{"margin": "auto", "width": "50%", "textAlign": "center"}}>
						<a id="saveTreeLink" href="/#" onClick={(event) => this.saveData(event)}>{/*Save current tree*/}</a> {/*this is programatically clicked in Navbar.js*/}
						<a id="exportGameLink" href="/#" onClick={(event) => this.exportGame(event)}>{/*Export game*/}</a> {/*this is programatically clicked in Navbar.js*/}
						<a id="embedGameLinkContainer" href="/#" onClick={(event) => this.embedGameContainer(event)}>{/*Generate embed link*/}</a>
						{/*<button onClick={(event) => this.treeRefView(event)}>TreeRef</button>*/}
						{/*<button onClick={(event) => this.printData(event)}>Print</button>*/}
					</div>
				</div>
			</div>
		);
	}
}

export default GameInterface;
