# Creating a server

[Español](../es/servidores.md) · [Back to installation](installation.md)

The installer creates the server for you, on any of these three clouds. It asks for a credential, which it uses once and does not store.
This is how to get it. If you would rather not hand it over, choose **I prefer to paste a text** and create the server by hand, as
[Without giving the installer any key](#without-giving-the-installer-any-key) explains.

Once it runs, how to update it, look after the backups and close it is in [Maintaining the server](maintenance.md).

These plans and their screens change often: when in doubt, each provider's documentation prevails.

**Status.** Automatic creation was tested against simulations of each API, and the AWS signature against its official suite, but not yet
against the real clouds. If it fails there, the paste a text option does the same by hand.

What was tested end to end is the SSH installation on Alpine and on Ubuntu, including restoring a backup on another server and rebooting.
The script also covers Debian, Fedora, Arch and openSUSE, not tested yet. Alpine's cloud images were tested on virtual machines: they
start with BIOS and with UEFI, the ARM one too, and run the pasted text as root.

**System.** The servers the installer creates run Alpine Linux, from its official cloud images
([alpinelinux.org/cloud](https://alpinelinux.org/cloud/)). AWS already has them published. Google and Oracle do not: the installer
downloads the image, checks its SHA-512, uploads it to a bucket in your account and turns it into an image of its own. Once the server
starts, it deletes the bucket and the image. On Google that adds a few minutes; on Oracle, importing the image can take half an hour
or more.

## Oracle Cloud

This is the recommended one: free with no time limit. Machines are ARM and sometimes none are available: the installer tries each zone,
and if there are none, it creates a smaller x86 one. Oracle may reclaim idle instances of free accounts, so do not leave it unused.

1. Create an account at [oracle.com/cloud/free](https://www.oracle.com/cloud/free/). It asks for a card to verify you.
2. Top right, your profile, **My profile**, **API keys**, **Add API key**. Download the private key.
3. Oracle shows you a block with everything the installer asks for: `user`, `fingerprint`, `tenancy` and `region`.
4. Paste that data in the installer, along with the contents of the private key file.

[Oracle's documentation on API keys](https://docs.oracle.com/en-us/iaas/Content/API/Concepts/apisigningkey.htm).

When you are done, delete that API key: the installer no longer needs it.

## AWS

Free for up to 6 months, or until the credits run out: enough for one election. When the plan ends the account closes and data is
deleted after 90 days, so leave nothing there.

1. Create an account at [aws.amazon.com/free](https://aws.amazon.com/free/).
2. Go to **IAM**, **Users**, **Create user**. Give it the `AmazonEC2FullAccess` permission.
3. In that user, **Security credentials**, **Create access key**. Copy both parts.
4. Paste them in the installer. Region `sa-east-1` is São Paulo, the closest one.

[AWS documentation on access keys](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_access-keys.html).

When you are done, delete the user: the installer no longer needs it.

## Google Cloud

The machine is free, but the IP address is charged: about USD 3.65 a month. The free plan only exists in the United States, and that is
where the installer creates it.

1. Create an account and a project at [console.cloud.google.com](https://console.cloud.google.com/), and enable billing.
2. Enable the **Compute Engine API** in that project.
3. **IAM & Admin**, **Service accounts**, **Create service account**. Give it the **Compute Admin** and **Storage Admin**
   roles (the latter, to upload Alpine's image).
4. In that account, **Keys**, **Add key**, **JSON**. A file gets downloaded.
5. Paste the contents of that file in the installer.

[Google's documentation on service accounts](https://cloud.google.com/iam/docs/service-account-creds).

When you are done, delete that key.

## Without giving the installer any key

First reserve a fixed address in your cloud: reserved IP on Oracle, Elastic IP on AWS, static IP on Google. Choose **I prefer to
paste a text** and type it: the server starts knowing which one is its own, even if you give it to the machine after creating it. At
the end, the installer gives you a block. Create the server yourself, on any provider:

- **System:** Alpine Linux 3.24. If your provider does not offer it, Debian 13.
- **Size:** 1 GB of memory and 20 GB of disk are enough.
- **Fixed address:** the one you reserved. Oracle and Google let you choose it when creating the machine; on AWS it is associated
  as soon as the machine is created.
- **Open ports:** 80 and 443 on TCP, and 443 on UDP. Port 22 only if you are going to get in to maintain it.
- **Block:** paste it in the startup field. It is called *user data*, *cloud-init* or *startup script*, depending on the provider.

The server installs itself in a few minutes. Go back to the installer and tap **Check**.

If you left the address empty, the server uses the one it had when it started. To change it later, get into the server and tell it,
with yours instead of this one:

```sh
sudo urna direccion 203.0.113.24
```

The block stays stored in that cloud account. It holds nothing that opens your data: what follows explains it.

## What stays stored in the cloud

When the installer creates the server, or when you paste the block, the cloud stores that block as the machine's *user data*, and
never deletes it. It holds the backups' **public key**, which encrypts them but cannot open them, and the setup code, only as a digest
it cannot be taken out of. The database password and the key of the sealed fields do not go through it: they are made on the server.

The **recovery key**, the only one that opens the backups, never reaches the server or the cloud: it stays in your access file.
Neither someone who sees the cloud account nor a program running on the server can open a backup, neither the server's nor the
bucket's. The other side of it: if you lose that key, nobody can give it back. Keep the access file in two places.
