import React, { useEffect } from 'react';
import { FiArrowDown, FiArrowLeft, FiBookOpen, FiChevronDown, FiInfo } from 'react-icons/fi';
import { FaBars, FaFileExport, FaSave } from 'react-icons/fa';
import logo from '../../Assets/InitLogo_LetterOnly.png';
import { ThemeSelect } from '../../theme';
import './style.css';

const editorTopics = [
	['view', 'View item details'],
	['add', 'Add item'],
	['addTitle', 'Title'],
	['addContent', 'Node content'],
	['addSkip', 'Skip to'],
	['addSound', 'Add sound'],
	['addVariables', 'Variables'],
	['addConditions', 'Conditions'],
	['delete', 'Delete item'],
	['edit', 'Edit item'],
	['deleteChild', 'Delete children'],
	['transferNode', 'Transfer node'],
	['expand', 'Expand all'],
	['collapse', 'Collapse all'],
];

export default function About() {
	useEffect(() => {
		// The route can render after the browser's initial fragment lookup.
		document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
	}, []);

	return (
		<div id="aboutMain">
			<header className="help-hero" id="logo">
				<div className="help-shell">
					<div className="help-header">
						<a className="help-brand" href="/">
							<img src={logo} alt="" width="36" height="36" />
							<span>TextSimEngine</span>
						</a>
						<div className="help-header-actions">
							<a className="help-home" href="/"><FiArrowLeft aria-hidden="true" /> Home</a>
							<ThemeSelect />
						</div>
					</div>
					<div className="help-intro">
						<h1>TextSimEngine Help</h1>
						<p>Learn how to build, save, and share an interactive story with the original editor.</p>
						<a className="help-start" href="#help"><FiBookOpen aria-hidden="true" /> Read the guide <FiArrowDown aria-hidden="true" /></a>
					</div>
				</div>
			</header>

			<div className="help-shell help-layout">
				<nav className="help-nav" aria-label="On this page">
					<h2>On this page</h2>
					<ul>
						<li><a href="#aboutApp">About the app</a></li>
						<li><a href="#help">Getting started</a></li>
						<li><a href="#signup">Signing up</a></li>
						<li><a href="#login">Logging in</a></li>
						<li>
							<a href="#create">Creating your game</a>
							<details>
								<summary>Editor topics <FiChevronDown aria-hidden="true" /></summary>
								<ul>
									{editorTopics.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}
								</ul>
							</details>
						</li>
						<li><a href="#save">Saving your game</a></li>
						<li><a href="#export">Exporting your game</a></li>
						<li><a href="#embed">Embedding your game</a></li>
						<li><a href="#logout">Logging out</a></li>
						<li><a href="#important">Important notes</a></li>
						<li><a href="#acknowledgement">Acknowledgement</a></li>
						<li><a href="#aboutDev">About the developer</a></li>
					</ul>
				</nav>

				<main className="help-content">
					<section className="help-panel" id="aboutApp">
						<h2>About the app</h2>
						<p>TextSimEngine is a game engine that is used to create text-based games.</p>
						<p>This application gives you the power to turn your stories into interactive stories
							even without programming knowledge!</p>
						<p>Its goal is to help make development of text-based games easier for everyone with the
							implementation of a drag-and-drop graphical user interface and to make games accessible for
							everyone with embeddable versions of the games they created.</p>
					</section>

					<section className="help-panel" id="help">
						<h2 id="gettingStarted">Getting started</h2>
						<ol className="help-steps">
							<li><h3 id="signup">Signing up</h3>
								Create your first game in less than a minute, and it's free! Are you wondering what the labels mean?
								<ul className="help-subtopics">
									<li><strong>Alias</strong>
										<p>This is what you use to login to your game. Somewhat similar to a username in other sites.</p>
									</li>
									<li><strong>Name</strong>
										<p>This is your game's name in public upon export. This is basically your game's title. Get creative!</p>
									</li>
									<li><strong>Password</strong>
										<p>Pretty self-explanatory. This is your password, which you use for restricting access to the game. Make sure to remember your password (since we don't offer a password recovery option yet).</p>
									</li>
								</ul>
								After filling up the fields, hit the "Submit" button and you're ready to make your first game!
							</li>
							<li><h3 id="login">Logging in</h3>
								If you already have a game and you want to edit it, just go to the login section of the start page and enter your game's alias and password.
							</li>
							<li>
								<h3 id="create">Creating your game</h3>
								You're finally ready to make some games!<br /><br />
								In the starting screen, you should see that there is an item called a "node" with the content "Edit this content". This is your root node. This can never be deleted, and can only be edited. You have to start somewhere!<br /><br />
								Right-click on the node to view the context menu. The options in the menu are described below.<br />
								<ul className="help-subtopics">
									<li><h4 id="view">View item details</h4>
										<p>This shows all the attributes of the specific node you chose. It shows its title, name, ID, previous page, which node it skips to, child nodes, variables associated with it, and the conditions for those variables.<br />
										These will be explained further in the addition of new nodes on the next part.</p>
									</li>
									<li><h4 id="add">Add item</h4>
										<div>Upon clicking this option, it shows a window where you can specify what your newly added node will be.
											<div>
												<h5 id="addTitle">Title</h5>This is the title of your node. You can use it later to track your work and identify which node is which, especially when you specify skips for the nodes.<br />
												<h5 id="addContent">Node content</h5>This is your node's main content. This is the main message that will be displayed when your game is exported for playing. In short, this is where the bulk of your story goes! If you also want to include changing components to your game, like a player's name or an inventory of items check out the variables section of the guide!<br />
												<h5 id="addSkip">Skip to</h5>This is where you define if your node will skip to another node afterwards. These can only be applied on nodes that do not have child nodes, as the node they're skipping to will basically be their only "child".<br />
												<h5 id="addSound">Add Sound</h5>This is the section where you can add sounds to your current node. You can use any sound format (ie. mp3, wav) on the internet as long as they are publicly available or downloadable, and as long as you have the proper rights to use them either personally or commercially (ex. This sample sound from <a href="https://gamesounds.xyz/OpenBundle/Background%20Music%20and%20Loops/Elevator%20Music%20%28loop%29.mp3">Gamesounds</a>).<br />
												<h5 id="addVariables">Variables</h5>This is where you may add variables. Remember that it was said on the first part of this page that you don't need programming skills? Now, you'll get to learn a bit of it!<br /><br />
												What these variables do is add a bit of twist to your game. Say you want to greet a player by their name <s>but God said "you can't"</s>, this part gives you the option to greet the player hello!<br />
												You can also define things here that you want to change throughout the game (for example, a backpack that can store different items). Simply follow these syntax to learn how to manipulate variables!<br /><br />
												<p>
													<strong>Creator-defined variables</strong> - these are variables you don't want the player to change, or at least the only ones that you the creator can change.<br />
													The syntax is: <i>(without the asterisks(*))</i><br /><code>*variable_name*=*variable_value*</code><br />
													For strings, use the syntax <i>(without the asterisks(*))</i>:<br /><code>*variable_name*="*variable_value*"</code><br />
													To put them inside your node's content, use this syntax: <i>(without the asterisks(*))</i><br />
													<code>{`{*variable_name*}`}</code><br /><br />
													<strong>Player-defined variables</strong> - these are variables you give the player the option to change. These are basically user-inputs.<br />
													The syntax is:<i>(without the asterisks(*))</i><br /><code>*variable_name*=input</code><br />
													To put them inside your node's content, use this syntax: <i>(without the asterisks(*))</i><br />
													<code>{`{*variable_name*=input}`}</code><br /><br />
												</p>
												<h5 id="addConditions">Conditions</h5>This is hidden at first, but the "Add condition" will be available once you define your variables. These add more twists to your game, as it can use your variables to generate a skip to a different node or hide the specific node upon meeting the condition.<br />
												This is another bit of programming, and you will learn to make your game a lot more interactive. The specifics are explained below.<br /><br />
												<p>
													<strong><i>if</i> ______</strong> - This is where you define when your condition should trigger. Say for example, you defined a variable named <code>apples=10</code> and you decided to change the value throughout the game, and upon reaching 100 you want to do something, whether finishing the game, hiding a node, or something else. In here you just have to do <code>if apples=100</code> and change the other two components to your liking.<br /><br />
													<strong>Skip to</strong> - This is where you define which node you want to go to if the given condition is achieved. Say you want to end the game, you choose the option that shows the title of the last page of the game.<br /><br />
													<strong>Hide choice</strong> - This is where you hide the node you're currently working with. Say you have a variable named <code>money=100</code> but this node requires the player's <code>money</code> to be <code>1000</code>. You can then choose to tick this option to disallow them from accessing the next node.<br />
												</p>
											</div>
										</div>
									</li>
									<li><h4 id="delete">Delete item</h4>
										This is pretty self-explanatory, as clicking this node will give you a prompt to delete the current node. Take note that deleting a node also deletes its children! (Also, remember that the root node can never be deleted)
									</li>
									<li><h4 id="edit">Edit item</h4>
										If you followed how to add a new node, then you just basically apply it here as well since editing a node only changes what is already in an existing node.
									</li>
									<li><h4 id="deleteChild">Delete children</h4>
										This is almost the same as deleting a node, except it only deletes the node's children and keeps the current node.
									</li>
									<li><h4 id="transferNode">Transfer node</h4>
										This allows you to change a node's parent, and transfer it to another one. Just select the appropriate title of the respective node in the dropdown.
									</li>
									<li><h4 id="expand">Expand all</h4>
										Selecting this shows all the children of a certain node.
									</li>
									<li><h4 id="collapse">Collapse all</h4>
										Selecting this hides all the children of a certain node.
									</li>
								</ul>
							</li>
							<li><h3 id="save">Saving your game</h3>
								Once you think your game is good enough, or you just want to take a break for a bit you can save your game! Just open the hamburger menu (<FaBars aria-hidden="true" />) on the top left corner and select "<FaSave aria-hidden="true" /> Save Game" from the options. You will be alerted that your game has been saved, and now you can take a break or better yet, export and embed your game for everyone else to play!
							</li>
							<li><h3 id="export">Exporting your game</h3>
								Choosing this option means that you want to check how the actual game would look like. Once again, simply open the hamburger menu (<FaBars aria-hidden="true" />) on the top left corner and select "<FaFileExport aria-hidden="true" /> Export Game" from the options. This will generate a your game on the server, and once it's done then it will be ready for embedding onto your website!
							</li>
							<li><h3 id="embed">Embedding your game</h3>
								After the export process is done, you can finally share your game! You can choose to embed it on your website, or just play the game as is in all its glory. Take note though that you should export the game first for the embed to actually work.
							</li>
							<li><h3 id="logout">Logging out</h3>
								If you have already done what you need to do or discard your progress and revert it to its last saved state, you can select the logout option.
							</li>
						</ol>
					</section>

					<section className="help-panel help-notes" id="important">
						<h2><FiInfo aria-hidden="true" /> Important notes</h2>
						<ol>
							<li>Again, make sure to remember your password as the app currently doesn't have any way of recovering forgotten passwords. Please <a href="mailto:jdaguila@up.edu.ph">send an email to the developer</a> if you have forgotten your password for help.</li>
							<li>Before saving your game, make sure that you have <strong>expanded all</strong> the nodes of your game, as the game engine only saves what is visible on the currently expanded tree.</li>
						</ol>
					</section>

					<section className="help-panel" id="acknowledgement">
						<h2>Acknowledgement</h2>
						<p>I would like to thank Ma'am Katrina Joy Abriol-Santos, for always guiding me and for always giving me ideas for my special problem. I am very grateful for your assistance, and for the opportunity you have given me to create this application.</p>
						<p>I would also like to thank my fellow friends, especially my course mates here in the university who helped me as well. Without them, I would not have the motivation to finish this special problem. Thank you for your support and help throughout my study.</p>
						<p>Lastly, I would also like to express my gratitude to my parents who never got tired of encouraging me and providing me support while I was working on my special problem. Without their efforts, I would never have made it to where I am right now.</p>
					</section>
					<section className="help-panel" id="aboutDev">
						<h2>About the developer</h2>
						<p>
							<strong>Janzen Christian D. Aguila</strong> is an undergraduate BS
							Computer Science student at the University at the
							Philippines Los Baños. He is one of the developers
							for the Alliance of Computer Science Students - UPLB.
							He likes to explore web development and
							has worked on different projects involving the use
							of different web development frameworks.
						</p>
						<p>This application is presented to the</p>
						<div className="help-credit-links">
							<a href="http://ics.uplb.edu.ph/" target="_blank" rel="noopener noreferrer">Institute of Computer Science</a>
							<a href="https://cas.uplb.edu.ph/" target="_blank" rel="noopener noreferrer">College of Arts and Sciences</a>
							<a href="https://www.uplb.edu.ph/index.php/home" target="_blank" rel="noopener noreferrer">University of the Philippines Los Baños</a>
						</div>
						<p>in partial fulfillment of the requirements for</p>
						<h3>CMSC 190</h3>
						<p>Special Problems</p>
					</section>
				</main>
			</div>
			<footer className="help-shell help-footer" id="end">
				<small>Copyright © 2019–{new Date().getFullYear()} Janzen Christian Aguila. All Rights Reserved.</small>
				<a href="#logo">Back to top ↑</a>
			</footer>
		</div>
	);
}
