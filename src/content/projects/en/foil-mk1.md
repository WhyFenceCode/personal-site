---
title: aQuaFoil Mark-1 Foils
year: 2026
kind: Design Team Project
category: design team
role: Manager
stack: [FEA, Engineering Design, Python, Fusion]
summary: Building the first competition foils for aQuaFoil
art: tidal
model: /models/foil-builder.glb
modelAngle: { turn: 54, tilt: 26 }
featured: true
order: 1
links:
  - { label: Geometry Generator GitHub, url: "https://github.com/WhyFenceCode/FoilBuilder" }
  - { label: Layup Planner GitHub, url: "https://github.com/WhyFenceCode/FoilLayup" }
---

## What is my role at aQuaFoil?
aQuaFoil is an up-and-coming design team at Queen's Engineering, building a hydrofoiling sustainable moth to take part in the [SuMoth Challenge](https://sumoth.org/). Within the team, I am the CFD Foil Manufacturing Lead, which means it is my job to take the ideal foil geometries and lead the team in turning them from a vision into a tangible production plan, and eventually a part. I need to keep the final goal and current steps in mind while also managing my team and directing them in the right direction.

## The Project
In my role on the team, now in its second year, I am in charge of building the Mark 1 foils that will be used in our first round of competition. To do so, we have been working through a number of small steps, getting ever closer to our goal of supplying the team with multiple sets of competition foils, all built to the highest engineering standards while remaining sustainable.

## Already Done
### Software
I, along with agentic help, wrote the layup generation software to enable finite element analysis. I also modified my team lead [Thomas Hung](https://www.thomashung.space/)'s original foil generator, adding flap options, verticals, and more options for testing and generation. We also made software that generates layups. I worked with common materials, as well as the sustainable ones we expect to use in the [SuMoth Challenge](https://sumoth.org/), to make a standard library that anyone using the tool can draw from. Claude helped generate a custom Fusion UI that lets the user render a preview of the foil cross-section after they set their layup. The tool can then generate the final meshes over a period of around 20 minutes. Still in progress is the system's ability to unwrap geometry so that it can be cut from the composite mat.

### Finite Element Analysis Testing
Using PrePoMax, I am able to run finite element analysis to test the strength and deflection of the foils, testing their safety and effectiveness. In the future we will use the optimised geometries. As we get started, we are building out our PrePoMax pipeline, getting ready to test against the optimised geometries as we receive them. Below is an example of the PrePoMax outputs.

![PrePoMax Results](./images/PrePoMaxTest.png)

## The Future
### Materials Testing
In the near future, my team and I will evaluate a number of test layups to help us determine which materials would be best used on the final foils. In this phase we will also help characterise the materials' physical constants, as for some of the experimental sustainable materials we plan on using, this data is not widely available or is not precise enough for what we need.

### Layup Design
Using the data from the material characterisation, we will plan out our layup materials and their regions, basing our decisions on maximising strength and minimising weight and cost.

### Finite Element Analysis Runs
Our layup candidates will be run through PrePoMax to determine their structural stability and ensure that they are safe to run under competition loads.

### Fabrication Procedure
After deciding on a final design for each foil layup, we will plan out a procedure to build each foil, allowing for a repeatable method for all foils.

### First Fabrication
Following our procedure, we will fabricate our first set of foils and revise the procedure based on what we learn.

### Destructive Testing
The first set of foils will likely have errors and will be used mainly as a learning process. Because of this, and to avoid wasting a set of partially good foils, this set will undergo both non-destructive and destructive materials testing to validate the simulation results and provide insights into any modifications that need to be made.

### Final Fabrication
Using the updated procedure from the lessons learned in both fabrication and testing, we will produce three sets of competition-ready foils to take with us to Italy.